// Make an existing account an admin. There is deliberately no way to become
// admin from the app itself (email verification is off, so an email address
// alone does not prove identity).
//
// Usage: npm run admin:promote -- you@example.com
// Reads DATABASE_URL from .env.local. For production, point it at
// Neon: DATABASE_URL="<Neon URL>" npm run admin:promote -- you@example.com
import postgres from "postgres";

const email = process.argv[2]?.trim().toLowerCase();
const url = process.env.DATABASE_URL;

if (!email || !url) {
  console.error("Usage: npm run admin:promote -- <email>  (DATABASE_URL comes from .env.local)");
  process.exit(1);
}

const sql = postgres(url, { max: 1 });
try {
  const rows = await sql`
    update users set role = 'admin', updated_at = now()
    where lower(email) = ${email}
    returning email`;
  if (rows.length === 0) {
    console.error(`No account found for ${email}. Sign up first, then run this again.`);
    process.exitCode = 1;
  } else {
    console.log(`${rows[0].email} is now an admin.`);
  }
} finally {
  await sql.end();
}
