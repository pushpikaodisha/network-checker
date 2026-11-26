const express = require("express");
const { exec } = require("child_process");
const os = require("os");
const dns = require("dns").promises;
const app = express();
const port = process.env.PORT || 3000;

app.use(express.static(__dirname));

app.get("/api/info", (req, res) => {
  res.json(getNetworkInfo());
});

// Helper to get local network prefix and full IP
function getNetworkInfo() {
  const interfaces = os.networkInterfaces();
  for (let iface in interfaces) {
    for (let alias of interfaces[iface]) {
      if (alias.family === "IPv4" && !alias.internal) {
        return {
          ip: alias.address,
          prefix: alias.address.split(".").slice(0, 3).join("."),
        };
      }
    }
  }
  return { ip: "127.0.0.1", prefix: "192.168.1" };
}

// Function to resolve hostname
async function getHostname(ip) {
  try {
    const hostnames = await dns.reverse(ip);
    return hostnames[0] || "Unknown Device";
  } catch (err) {
    return "Unknown Device";
  }
}

app.get("/scan", async (req, res) => {
  const netInfo = getNetworkInfo();
  console.log(
    `[DEBUG] Starting scan for subnet: ${netInfo.prefix}.0/24 (Local IP: ${netInfo.ip})`,
  );

  // Step 1: Populating ARP cache
  // We ping in batches to avoid overwhelming the system
  const batchSize = 50;
  for (let i = 1; i <= 254; i += batchSize) {
    const pings = [];
    for (let j = i; j < i + batchSize && j <= 254; j++) {
      const targetIp = `${netInfo.prefix}.${j}`;
      pings.push(
        new Promise((resolve) => {
          exec(`ping -n 1 -w 100 ${targetIp}`, () => resolve());
        }),
      );
    }
    await Promise.all(pings);
    console.log(
      `[DEBUG] Pinged batch ${i} to ${Math.min(i + batchSize - 1, 254)}`,
    );
  }

  // Step 2: Parse ARP table
  exec("arp -a", async (error, stdout) => {
    if (error) {
      console.error("[ERROR] Failed to run arp -a:", error);
      return res.status(500).json({ error: "Failed to execute ARP command" });
    }

    console.log("[DEBUG] ARP table output received. Length:", stdout.length);
    const lines = stdout.split("\n");
    const devices = [];

    // Match IP and MAC. Windows arp -a format: 192.168.1.1      00-11-22-33-44-55     dynamic
    const arpRegex = /(\d+\.\d+\.\d+\.\d+)\s+([0-9a-f-]{17})/i;

    for (let line of lines) {
      const match = line.match(arpRegex);
      if (match) {
        const ip = match[1];
        const mac = match[2].toUpperCase().replace(/-/g, ":");

        // Only include if it's on the same subnet
        if (ip.startsWith(netInfo.prefix)) {
          const name = await getHostname(ip);
          devices.push({ ip, mac, name });
          console.log(`[DEBUG] Found device: ${ip} (${name})`);
        }
      }
    }

    console.log(`[DEBUG] Scan complete. Found ${devices.length} devices.`);
    res.json(devices);
  });
});

app.listen(port, () => {
  console.log(`Scanner server running on http://localhost:${port}`);
});
