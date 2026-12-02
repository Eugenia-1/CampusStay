require('dotenv').config();
const { openDb } = require('./database');
openDb();
console.log('CampusStay database initialised at', process.env.DB_FILE || './data/campusstay.db');
