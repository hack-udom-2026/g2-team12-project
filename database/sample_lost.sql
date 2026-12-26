INSERT INTO items (name, place, date, type, category, image, status, secret, reporter)
SELECT 'กระเป๋าสตางค์หนังสีน้ำตาล', 'โรงอาหาร', '2026-12-25T12:00', 'lost', 'bag', '', 'searching', 'ซองในมีรูปถ่ายครอบครัว', 'มิ้นท์ ม.4/3'
WHERE NOT EXISTS (SELECT 1 FROM items WHERE name = 'กระเป๋าสตางค์หนังสีน้ำตาล');

INSERT INTO items (name, place, date, type, category, image, status, secret, reporter)
SELECT 'หูฟังบลูทูธสีขาว เคสติดสติกเกอร์ดาว', 'ห้องสมุด', '2026-12-25T15:30', 'lost', 'other', '', 'searching', 'เคสมีรอยขีดเขียนชื่อเล่นไว้', 'เจมส์ ม.5/2'
WHERE NOT EXISTS (SELECT 1 FROM items WHERE name = 'หูฟังบลูทูธสีขาว เคสติดสติกเกอร์ดาว');

INSERT INTO items (name, place, date, type, category, image, status, secret, reporter)
SELECT 'ไม้บรรทัดใส 30 เซนติเมตร', 'ห้อง 2-4', '2026-12-24T14:10', 'lost', 'stationery', '', 'searching', 'ปลายไม้บรรทัดเขียนชื่อย่อไว้', 'พลอย ม.2/1'
WHERE NOT EXISTS (SELECT 1 FROM items WHERE name = 'ไม้บรรทัดใส 30 เซนติเมตร');

INSERT INTO items (name, place, date, type, category, image, status, secret, reporter)
SELECT 'กระเป๋าเป้สีชมพู มีตุ๊กตาห้อย', 'หน้าห้องพักครู', '2026-12-26T08:15', 'lost', 'bag', '', 'searching', 'ช่องซิปในมีป้ายชื่อเขียนว่า มะปราง', 'มะปราง ม.3/4'
WHERE NOT EXISTS (SELECT 1 FROM items WHERE name = 'กระเป๋าเป้สีชมพู มีตุ๊กตาห้อย');

INSERT INTO items (name, place, date, type, category, image, status, secret, reporter)
SELECT 'แว่นตากรอบดำเลนส์สายตา', 'ห้อง 4-1', '2026-12-26T09:40', 'lost', 'other', '', 'searching', 'ขาแว่นด้านซ้ายมีรอยเทปพันไว้', 'ภูมิ ม.6/1'
WHERE NOT EXISTS (SELECT 1 FROM items WHERE name = 'แว่นตากรอบดำเลนส์สายตา');

INSERT INTO items (name, place, date, type, category, image, status, secret, reporter)
SELECT 'กล่องข้าวสีฟ้า ฝาติดสติกเกอร์แมว', 'โรงอาหาร', '2026-12-26T12:05', 'lost', 'other', '', 'searching', 'ช้อนส้อมในกล่องเป็นสีเงิน มีชื่อย่อ ก.ไก่', 'กวาง ม.1/2'
WHERE NOT EXISTS (SELECT 1 FROM items WHERE name = 'กล่องข้าวสีฟ้า ฝาติดสติกเกอร์แมว');
