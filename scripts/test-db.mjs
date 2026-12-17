// Each run starts in a new in-memory database and never reads DATABASE_URL.
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const readSQL = async path => (await readFile(new URL('../database/' + path, import.meta.url), 'utf8')).replace(/^\uFEFF/, '')
const { PGlite } = await import('@electric-sql/pglite').catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND') {
    throw new Error('Thiếu PGlite. Chạy npm ci trong thư mục ai-stylist rồi thử lại.', { cause: error })
  }
  throw error
})
const db = new PGlite()
try {
  await db.exec(await readSQL('migrations/AI-Stylist-PostgreSQL.sql'))
  const result = await db.query(`
    SELECT count(DISTINCT c.table_name)::int AS tables, count(*)::int AS columns,
      (SELECT count(*)::int FROM pg_constraint WHERE contype = 'f'
        AND connamespace = 'ai_stylist'::regnamespace) AS foreign_keys
    FROM information_schema.columns c
    JOIN information_schema.tables t USING (table_schema, table_name)
    WHERE c.table_schema = 'ai_stylist' AND t.table_type = 'BASE TABLE'
  `)
  assert.deepEqual(result.rows[0], { tables: 20, columns: 130, foreign_keys: 23 }, 'Kiểm tra lại các thay đổi so với thiết kế V3')
  const orderMigration = await readSQL('migrations/002-wardrobe-order.sql')
  await db.exec(orderMigration)
  await db.exec(orderMigration)
  console.log('V3 • 20 bảng, 130 cột, 23 khóa ngoại.')
  const tests = await readSQL('tests/AI-Stylist-Kiem-thu.sql')
  for (let i = 1; i <= 2; i++) {
    const results = await db.exec(tests)
    assert.ok(results.some(step => step.rows?.[0]?.result === 'PASS'), 'Chưa nhận được kết quả PASS')
    const after = await db.query('SELECT count(*)::int AS n FROM ai_stylist.accounts')
    assert.equal(after.rows[0].n, 0, 'Dữ liệu thử chưa được hoàn tác')
    console.log('Lần ' + i + ' • PASS • đã hoàn tác dữ liệu thử.')
  }
} finally {
  await db.close()
}
