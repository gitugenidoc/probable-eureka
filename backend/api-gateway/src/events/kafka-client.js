const { Kafka } = require("kafkajs");

let kafka;
let producer;
let consumer;

async function initializeKafka() {
  kafka = new Kafka({
    clientId: "genidochayat-api-gateway",
    brokers: [process.env.KAFKA_HOST || "localhost:9092"],
    ssl: process.env.NODE_ENV === "production" ? {} : false,
    sasl:
      process.env.KAFKA_SASL_ENABLED === "true"
        ? {
            mechanism: "plain",
            username: process.env.KAFKA_SASL_USERNAME,
            password: process.env.KAFKA_SASL_PASSWORD,
          }
        : undefined,
  });

  producer = kafka.producer();
  consumer = kafka.consumer({ groupId: "genidochayat-api-gateway" });

  try {
    await producer.connect();
    await consumer.connect();
    console.log("Kafka initialized");
  } catch (err) {
    console.log("Kafka unavailable locally, passing mocked instance.");
    producer = {
      send: async (data) =>
        console.log("[MOCK KAFKA PRODUCER] Event:", JSON.stringify(data)),
      disconnect: async () => {},
    };
    consumer = {
      connect: async () => {},
      subscribe: async () => {},
      run: async () => {},
      disconnect: async () => {},
    };
  }
}

async function closeKafka() {
  if (producer) await producer.disconnect();
  if (consumer) await consumer.disconnect();
  console.log("Kafka connections closed");
}

function getProducer() {
  if (!producer) {
    throw new Error("Kafka producer not initialized");
  }
  return producer;
}

function getConsumer() {
  if (!consumer) {
    throw new Error("Kafka consumer not initialized");
  }
  return consumer;
}

async function publishEvent(topic, key, value) {
  const producer = getProducer();
  await producer.send({
    topic,
    messages: [
      {
        key,
        value: JSON.stringify(value),
      },
    ],
  });
}

module.exports = {
  initializeKafka,
  closeKafka,
  getProducer,
  getConsumer,
  publishEvent,
};
