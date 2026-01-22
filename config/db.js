import mongoose from 'mongoose';

/**
 * Connect to MongoDB with modern 2026 production best practices
 * - Connection pooling
 * - Reasonable timeouts
 * - Error handling & graceful reconnection
 * - Environment-aware configuration
 */
const connectDB = async () => {
  // Early exit if no connection string
  if (!process.env.MONGO_URI) {
    console.error('❌ MONGO_URI environment variable is not set');
    process.exit(1);
  }

  const connectionOptions = {
    // ── Core connection settings ────────────────────────────────
    maxPoolSize: 10,                    // 10-50 is typical range for most apps
    minPoolSize: 2,                     // Keep a few warm connections
    maxIdleTimeMS: 10000,               // Close idle connections after 10s
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
    family: 4,                          // Prefer IPv4 (helps in some Docker/Render setups)

    // ── Production optimizations ────────────────────────────────
    autoIndex: process.env.NODE_ENV !== 'production',
    retryWrites: true,
    w: 'majority',                      // Write concern - safer in replica sets

    // ── Modern security-related options (2025+) ─────────────────
    // authSource: 'admin',             // Uncomment if using different auth DB
    // tls: true,                       // Use only if connecting to Atlas with TLS
    // tlsCAFile: '/path/to/ca.pem'     // If using self-signed certs
  };

  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, connectionOptions);

    console.log(`MongoDB Connected → ${conn.connection.host}`);
    console.log(`  • Database: ${conn.connection.name}`);
    console.log(`  • Pool size: ${conn.connection.poolSize || 'default'}`);

    // ── Connection event listeners ──────────────────────────────
    mongoose.connection.on('connected', () => {
      console.log('MongoDB connection established');
    });

    mongoose.connection.on('error', (err) => {
      console.error('MongoDB connection error:', err.message);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('MongoDB disconnected! Attempting automatic reconnection...');
    });

    // Optional: Graceful shutdown handling
    process.on('SIGINT', async () => {
      await mongoose.connection.close();
      console.log('MongoDB connection closed due to app termination');
      process.exit(0);
    });

  } catch (err) {
    console.error('MongoDB connection failed:', err.message);
    // In production you might want to retry a few times before exiting
    process.exit(1);
  }
};

export default connectDB;
