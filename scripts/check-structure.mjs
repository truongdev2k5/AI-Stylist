import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const root = fileURLToPath(new URL('../', import.meta.url))
const file = path => join(root, path)
const read = path => readFileSync(file(path), 'utf8')
const folders = ['docs/use-cases/details', 'docs/diagrams/class', 'docs/architecture']
const modules = ['identity', 'media', 'wardrobe', 'context', 'recommendation', 'feedback', 'catalog']
for (const mod of modules) folders.push('apps/backend/src/modules/' + mod)
for (const folder of folders) {
  assert.ok(existsSync(file(folder)) && statSync(file(folder)).isDirectory(), 'Thiếu thư mục ' + folder)
}
for (const source of [
  'database/migrations/AI-Stylist-PostgreSQL.sql', 'database/tests/AI-Stylist-Kiem-thu.sql',
  'docs/database/AI-Stylist-ERD-V3.pdf', 'docs/database/AI-Stylist-Thiet-ke-CSDL-V3.docx',
  'docs/diagrams/sequence/AI-Stylist-Trinh-Tu-V2.pdf', 'docs/diagrams/activity/AI-Stylist-Hoat-Dong.pdf',
  'docs/use-cases/So-do-Use-Case-Tong-Quat-AI-Stylist-V9.png', 'docs/diagrams/class/AI-Stylist-Bieu-do-lop.drawio'
]) assert.ok(existsSync(file(source)) && statSync(file(source)).size > 0, 'Thiếu tệp ' + source)
const expected = Array.from({ length: 24 }, (_, i) => 'UC' + String(i + 1).padStart(2, '0'))
const codes = Array.from(read('docs/use-cases/README.md').matchAll(/^\| (UC\d{2}) \|/gm), m => m[1])
assert.deepEqual(codes, expected, 'Bảng tra cứu cần đủ UC01–UC24')
for (const [name, total] of [['use-cases/details', 7], ['diagrams/activity/png', 14], ['diagrams/sequence/png', 32]]) {
  const count = readdirSync(file('docs/' + name)).filter(n => n.endsWith('.png')).length
  assert.equal(count, total, 'Kiểm tra bộ ảnh ' + name)
}
console.log('PASS • 7 mô-đun, UC01–UC24, 7 sơ đồ chi tiết, 14 hoạt động, 32 trình tự.')
