// Chuẩn hóa SĐT Việt Nam về dạng 10 chữ số bắt đầu bằng 0
const normalizeVnPhone = (raw) => {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('84') && digits.length === 11) return `0${digits.slice(2)}`;
  return digits;
};

// Đồng bộ SĐT & địa chỉ về bảng customers trong 1 transaction (hợp nhất an toàn, không sinh 2 draft)
const syncCustomerPhoneInTx = async (
  client,
  { orderId, oldCustomerId, newPhone, shippingName, shippingAddress, shippingCity, sourceChannel, phoneEdited }
) => {
  if (!oldCustomerId) {
    return { customerId: null, merged: false, removedOldCustomer: false };
  }

  const cleanPhone = normalizeVnPhone(newPhone);
  const validAddr = shippingAddress && !String(shippingAddress).includes('Chưa rõ') ? shippingAddress : null;
  const validCity = shippingCity && !String(shippingCity).includes('Chưa rõ') ? shippingCity : null;

  // Nếu không đổi SĐT (hoặc chỉ đồng bộ địa chỉ), giữ truy vấn gọn nhẹ như cũ
  if (!phoneEdited || !cleanPhone) {
    if (validAddr || validCity) {
      await client.query(`
        UPDATE customers
        SET shipping_address = COALESCE($1, shipping_address),
            shipping_city = COALESCE($2, shipping_city),
            updated_at = NOW()
        WHERE id = $3;
      `, [validAddr, validCity, oldCustomerId]);
    }
    return { customerId: oldCustomerId, merged: false, removedOldCustomer: false };
  }

  const oldCustRes = await client.query(
    'SELECT id, phone, full_name FROM customers WHERE id = $1 LIMIT 1;',
    [oldCustomerId]
  );
  const oldCust = oldCustRes.rows[0];
  if (!oldCust || normalizeVnPhone(oldCust.phone) === cleanPhone) {
    if (validAddr || validCity) {
      await client.query(`
        UPDATE customers
        SET shipping_address = COALESCE($1, shipping_address),
            shipping_city = COALESCE($2, shipping_city),
            updated_at = NOW()
        WHERE id = $3;
      `, [validAddr, validCity, oldCustomerId]);
    }
    return { customerId: oldCustomerId, merged: false, removedOldCustomer: false };
  }

  // Kiểm tra SĐT mới B đã tồn tại ở hồ sơ khách khác hay chưa
  const targetRes = await client.query(
    'SELECT id FROM customers WHERE phone = $1 LIMIT 1;',
    [cleanPhone]
  );

  // TH1: Số B đã có sẵn ở targetId -> hợp nhất hội thoại, định danh và đơn draft hiện tại sang targetId
  if (targetRes.rows.length > 0 && targetRes.rows[0].id !== oldCustomerId) {
    const targetId = targetRes.rows[0].id;

    // Tránh tồn tại 2 đơn draft song song cùng khách trên cùng kênh
    await client.query(`
      UPDATE orders
      SET status = 'cancelled',
          note = COALESCE(note, '') || ' | Tự hủy do gộp hồ sơ SĐT',
          updated_at = NOW()
      WHERE customer_id = $1 AND source_channel = $2 AND status = 'draft' AND id <> $3;
    `, [targetId, sourceChannel, orderId]);

    await client.query(
      'UPDATE orders SET customer_id = $1, shipping_phone = $2, updated_at = NOW() WHERE id = $3;',
      [targetId, cleanPhone, orderId]
    );
    await client.query(
      'UPDATE conversations SET customer_id = $1 WHERE customer_id = $2 AND channel = $3;',
      [targetId, oldCustomerId, sourceChannel]
    );
    await client.query(
      'UPDATE customer_identities SET customer_id = $1 WHERE customer_id = $2 AND channel = $3;',
      [targetId, oldCustomerId, sourceChannel]
    );
    if (validAddr || validCity) {
      await client.query(`
        UPDATE customers
        SET shipping_address = COALESCE($1, shipping_address),
            shipping_city = COALESCE($2, shipping_city),
            updated_at = NOW()
        WHERE id = $3;
      `, [validAddr, validCity, targetId]);
    }

    // Chỉ xóa hồ sơ gõ nhầm cũ nếu hoàn toàn trống (không còn đơn hay hội thoại nào trỏ tới)
    const refRes = await client.query(`
      SELECT
        (SELECT COUNT(*)::int FROM orders WHERE customer_id = $1) AS order_cnt,
        (SELECT COUNT(*)::int FROM conversations WHERE customer_id = $1) AS conv_cnt;
    `, [oldCustomerId]);
    const ref = refRes.rows[0] || { order_cnt: 1, conv_cnt: 1 };
    let removedOldCustomer = false;
    if (ref.order_cnt === 0 && ref.conv_cnt === 0) {
      await client.query('DELETE FROM customer_identities WHERE customer_id = $1;', [oldCustomerId]);
      await client.query('DELETE FROM customers WHERE id = $1;', [oldCustomerId]);
      removedOldCustomer = true;
    }

    return { customerId: targetId, merged: true, removedOldCustomer };
  }

  // TH2: Số B chưa tồn tại -> kiểm tra hồ sơ A đã từng có đơn đã chốt/giao nào khác chưa
  const historyRes = await client.query(
    "SELECT 1 FROM orders WHERE customer_id = $1 AND id <> $2 AND status <> 'draft' LIMIT 1;",
    [oldCustomerId, orderId]
  );

  if (historyRes.rows.length === 0) {
    // Hồ sơ A chưa có lịch sử đơn cũ -> sửa thẳng SĐT trên dòng A
    await client.query(`
      UPDATE customers
      SET phone = $1,
          shipping_address = COALESCE($2, shipping_address),
          shipping_city = COALESCE($3, shipping_city),
          updated_at = NOW()
      WHERE id = $4;
    `, [cleanPhone, validAddr, validCity, oldCustomerId]);
    await client.query(
      'UPDATE orders SET shipping_phone = $1, updated_at = NOW() WHERE id = $2;',
      [cleanPhone, orderId]
    );
    return { customerId: oldCustomerId, merged: false, removedOldCustomer: false };
  }

  // Hồ sơ A đã có đơn thật trước đó -> tạo dòng mới cho B để bảo toàn lịch sử A
  const newCustRes = await client.query(`
    INSERT INTO customers (phone, full_name, shipping_address, shipping_city)
    VALUES ($1, $2, $3, $4)
    RETURNING id;
  `, [cleanPhone, shippingName || oldCust.full_name || 'Khách hàng', validAddr || 'Chưa rõ', validCity || 'Chưa rõ']);
  const newCustomerId = newCustRes.rows[0].id;

  await client.query(
    'UPDATE orders SET customer_id = $1, shipping_phone = $2, updated_at = NOW() WHERE id = $3;',
    [newCustomerId, cleanPhone, orderId]
  );
  await client.query(
    'UPDATE conversations SET customer_id = $1 WHERE customer_id = $2 AND channel = $3;',
    [newCustomerId, oldCustomerId, sourceChannel]
  );
  await client.query(
    'UPDATE customer_identities SET customer_id = $1 WHERE customer_id = $2 AND channel = $3;',
    [newCustomerId, oldCustomerId, sourceChannel]
  );

  return { customerId: newCustomerId, merged: false, removedOldCustomer: false };
};

module.exports = {
  normalizeVnPhone,
  syncCustomerPhoneInTx
};
