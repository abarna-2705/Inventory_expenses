const mysql = require('mysql2/promise');
require('dotenv').config();

async function testConnection() {
  console.log('Testing TCP Connection to MySQL...');
  try {
    const connection = await mysql.createConnection({
      host: 'localhost',
      port: 3306,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
    });
    console.log('✅ TCP Connection Success!');
    await connection.end();
  } catch (err) {
    console.error('❌ TCP Connection Failed:', err.message);
  }

  console.log('\nTesting Named Pipe Connection...');
  try {
    const pipeConnection = await mysql.createConnection({
      socketPath: process.env.DB_SOCKET_PATH,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
    });
    console.log('✅ Pipe Connection Success!');
    await pipeConnection.end();
  } catch (err) {
    console.error('❌ Pipe Connection Failed:', err.message);
  }
}

testConnection();
