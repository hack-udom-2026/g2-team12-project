INSERT INTO items (name, place, date, type, category, image, status, secret, reporter)
SELECT 'กระเป๋าสตางค์หนังสีน้ำตาล', 'โรงอาหาร', '2026-12-25T12:00', 'lost', 'bag', '', 'searching', 'ซองในมีรูปถ่ายครอบครัว', 'มิ้นท์ ม.4/3'
WHERE NOT EXISTS (SELECT 1 FROM items WHERE name = 'กระเป๋าสตางค์หนังสีน้ำตาล');

INSERT INTO items (name, place, date, type, category, image, status, secret, reporter)
SELECT 'หูฟังบลูทูธสีขาว เคสติดสติกเกอร์ดาว', 'ห้องสมุด', '2026-12-25T15:30', 'lost', 'other', '', 'searching', 'เคสมีรอยขีดเขียนชื่อเล่นไว้', 'เจมส์ ม.5/2'
WHERE NOT EXISTS (SELECT 1 FROM items WHERE name = 'หูฟังบลูทูธสีขาว เคสติดสติกเกอร์ดาว');

INSERT INTO items (name, place, date, type, category, image, status, secret, reporter)
SELECT 'ไม้บรรทัดใส 30 เซนติเมตร', 'ห้อง 2-4', '2026-12-24T14:10', 'lost', 'stationery', '', 'searching', 'ปลายไม้บรรทัดเขียนชื่อย่อไว้', 'พลอย ม.2/1'
WHERE NOT EXISTS (SELECT 1 FROM items WHERE name = 'ไม้บรรทัดใส 30 เซนติเมตร');
