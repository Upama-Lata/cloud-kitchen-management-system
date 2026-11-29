require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');

const PORT = process.env.PORT || 5000;

async function startLocalServer() {
  try {
    await connectDB();
    console.log('Connected to MongoDB Atlas');
    app.listen(PORT, () => {
      console.log(`KitchenPulse CKMS API running at http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

startLocalServer();
