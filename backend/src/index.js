require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const pinoHttp = require("pino-http");
const rateLimit = require("express-rate-limit");

const { connectDatabase, closeDatabase } = require("./db");
const { initializeRedis, closeRedis, getRedisClient } = require("./cache");
const { initializeKafka, closeKafka } = require("./events/kafka-client");
const sessionService = require("./lib/session-service");
const patientService = require("./lib/patient-service");
const medicalRecordsService = require("./lib/medical-records-service");
const appointmentService = require("./lib/appointment-service");
const doctorScheduleService = require("./lib/doctor-schedule-service");
const authRoutes = require("./routes/auth");
const userRoutes = require("./routes/users");
const patientRoutes = require("./routes/patients");
const appointmentRoutes = require("./routes/appointments");
const consultationRoutes = require("./routes/consultations");
const prescriptionRoutes = require("./routes/prescriptions");
const billingRoutes = require("./routes/billing");
const digitalCardRoutes = require("./routes/digital-cards");
const dmpRoutes = require("./routes/dmp-api");
const fhirRoutes = require("./routes/fhir");
const organizationRoutes = require("./routes/organization-api");
const cardRoutes = require("./routes/card-api");
const { authenticateToken, rbacMiddleware } = require("./middleware/auth");
const errorHandler = require("./middleware/error-handler");

const app = express();
const PORT = process.env.API_GATEWAY_PORT || 3000;

// ============================================================================
// Security Middleware
// ============================================================================
app.use(helmet());
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || "http://localhost:3001",
    credentials: true,
  }),
);

// Logging
app.use(
  pinoHttp({
    transport: {
      target: "pino-pretty",
      options: {
        colorize: true,
      },
    },
  }),
);

// Rate Limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
});
app.use(limiter);

// ============================================================================
// Body Parser
// ============================================================================
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ============================================================================
// Health Check
// ============================================================================
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "OK",
    timestamp: new Date().toISOString(),
    version: "0.0.1",
  });
});

// ============================================================================
// Public Routes (No Authentication Required)
// ============================================================================
app.use("/api/auth", authRoutes);

// ============================================================================
// Protected Routes (Authentication Required)
// ============================================================================
app.use("/api/users", authenticateToken, userRoutes);
app.use(
  "/api/patients",
  authenticateToken,
  rbacMiddleware("read_patient_dpi"),
  patientRoutes,
);
app.use("/api/appointments", authenticateToken, appointmentRoutes);
app.use("/api/consultations", authenticateToken, consultationRoutes);
app.use("/api/prescriptions", authenticateToken, prescriptionRoutes);
app.use("/api/billing", authenticateToken, billingRoutes);
app.use("/api/digital-cards", authenticateToken, digitalCardRoutes);
app.use("/api/dmp", authenticateToken, dmpRoutes);
app.use("/api/organization", authenticateToken, organizationRoutes);
app.use("/api/card", cardRoutes);

// ============================================================================
// FHIR Routes (Public for SIH Integration - with API Key)
// ============================================================================
app.use("/api/fhir", authenticateToken, fhirRoutes);

// ============================================================================
// Error Handler
// ============================================================================
app.use(errorHandler);

// ============================================================================
// Server Startup & Shutdown
// ============================================================================
async function startServer() {
  try {
    console.log("🚀 Starting GenidoChaYat API Gateway...");

    // Connect to database
    const db = await connectDatabase();
    console.log("✓ Database connected");

    // Initialize cache
    const redisClient = await initializeRedis();
    console.log("✓ Redis initialized");

    // Initialize session service
    sessionService.initialize(redisClient);
    console.log("✓ Session service initialized");

    // Initialize patient service
    patientService.initialize(db, redisClient);
    console.log("✓ Patient service initialized");

    // Initialize medical records service
    medicalRecordsService.initialize(db, redisClient);
    console.log("✓ Medical records service initialized");

    // Initialize appointment service
    appointmentService.initialize(db, redisClient);
    console.log("✓ Appointment service initialized");

    // Initialize doctor schedule service
    doctorScheduleService.initialize(db, redisClient);
    console.log("✓ Doctor schedule service initialized");

    // Initialize consultation service
    const consultationService = require("./lib/consultation-service");
    consultationService.initialize(db, redisClient);
    console.log("✓ Consultation service initialized");

    // Initialize billing service
    const billingService = require("./lib/billing-service");
    billingService.initialize(db, redisClient);
    console.log("✓ Billing service initialized");

    // Initialize digital card service
    const digitalCardService = require("./lib/digital-card-service");
    digitalCardService.initialize(db, redisClient);
    console.log("✓ Digital card service initialized");

    // Store redis client and db in app for routes
    app.locals.redisClient = redisClient;
    app.locals.db = db;

    // Initialize event bus
    await initializeKafka();
    console.log("✓ Kafka initialized");

    // Start server
    app.listen(PORT, () => {
      console.log(`✓ API Gateway listening on port ${PORT}`);
      console.log(`   Health check: http://localhost:${PORT}/health`);
      console.log(
        `   Supported hospitals: ${require("./lib/ldap-service").getSupportedHospitals().join(", ")}`,
      );
    });
  } catch (error) {
    console.error("❌ Failed to start server:", error);
    process.exit(1);
  }
}

async function shutdown() {
  console.log("\n🛑 Shutting down gracefully...");
  try {
    await closeKafka();
    await closeRedis();
    await closeDatabase();
    console.log("✓ All connections closed");
    process.exit(0);
  } catch (error) {
    console.error("❌ Error during shutdown:", error);
    process.exit(1);
  }
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

startServer();
