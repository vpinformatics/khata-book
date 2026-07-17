const { Pool } = require('pg')
const fs = require('fs')
const path = require('path')

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
})

async function run() {
  const client = await pool.connect()
  try {
    const files = fs
      .readdirSync(__dirname)
      .filter((f) => f.endsWith('.sql'))
      .sort()

    for (const file of files) {
      console.log(`Running: ${file}`)
      const sql = fs.readFileSync(path.join(__dirname, file), 'utf8')
      await client.query(sql)
      console.log(`✓ ${file}`)
    }
    console.log('\nAll migrations completed.')
  } catch (err) {
    console.error('Migration failed:', err.message)
    process.exit(1)
  } finally {
    client.release()
    await pool.end()
  }
}

run()
