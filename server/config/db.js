const mongoose = require("mongoose");
let pending;
async function connectDB() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!pending) {
    if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required");
    pending = mongoose.connect(process.env.MONGO_URI, { maxPoolSize: 10, serverSelectionTimeoutMS: 5000 })
      .then(() => mongoose.connection)
      .finally(() => { pending = undefined; });
  }
  return pending;
}
module.exports = connectDB;
