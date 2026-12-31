import { getCloudinarySetupStatus, probeCloudinary } from "../src/lib/cloudinary.js";
import { getFirebaseSetupStatus, probeFirebase } from "../src/lib/firebase.js";

async function main() {
  const firebaseStatus = getFirebaseSetupStatus();
  const cloudinaryStatus = getCloudinarySetupStatus();

  console.log("Firebase Realtime Database:");
  console.log(`  configured: ${firebaseStatus.configured} (auth: ${firebaseStatus.authMode})`);
  console.log(`  databaseURL: ${firebaseStatus.databaseUrl}`);
  console.log(`  serviceAccountPath: ${firebaseStatus.serviceAccountPath}`);
  if (firebaseStatus.serviceAccountEmail) console.log(`  serviceAccountEmail: ${firebaseStatus.serviceAccountEmail}`);
  if (firebaseStatus.warning) console.log(`  warning: ${firebaseStatus.warning}`);
  if (firebaseStatus.error) console.log(`  error: ${firebaseStatus.error}`);

  console.log("Cloudinary:");
  console.log(`  configured: ${cloudinaryStatus.configured}`);
  console.log(`  cloudName: ${cloudinaryStatus.cloudName ?? "(not set)"}`);
  console.log(`  folder: ${cloudinaryStatus.folder}`);

  const [firebaseProbe, cloudinaryProbe] = await Promise.all([
    firebaseStatus.configured ? probeFirebase() : Promise.resolve(null),
    cloudinaryStatus.configured ? probeCloudinary() : Promise.resolve(null),
  ]);

  console.log("");
  if (firebaseProbe) {
    console.log(`Firebase probe: ${firebaseProbe.ok ? "OK" : `FAILED — ${firebaseProbe.error}`}`);
  }
  if (cloudinaryProbe) {
    console.log(`Cloudinary probe: ${cloudinaryProbe.ok ? `OK — ${cloudinaryProbe.url}` : `FAILED — ${cloudinaryProbe.error}`}`);
  }

  const ready =
    firebaseStatus.configured &&
    cloudinaryStatus.configured &&
    firebaseProbe?.ok === true &&
    cloudinaryProbe?.ok === true;

  console.log("");
  console.log(ready ? "SETUP READY: both services verified." : "SETUP INCOMPLETE: see the notes above.");
  if (!ready) process.exitCode = 1;
  setTimeout(() => process.exit(process.exitCode ?? 0), 50);
}

await main();
