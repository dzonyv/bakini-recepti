// Clerk issues the tokens; CLERK_JWT_ISSUER_DOMAIN is the Clerk Frontend API URL and is set
// per Convex deployment (dev and prod differ). See docs.convex.dev/auth/clerk.
export default {
  providers: [
    {
      domain: process.env.CLERK_JWT_ISSUER_DOMAIN!,
      applicationID: "convex",
    },
  ],
}
