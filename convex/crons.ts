import { cronJobs } from "convex/server"

import { internal } from "./_generated/api"

const crons = cronJobs()

crons.daily("remove abandoned image uploads", { hourUTC: 2, minuteUTC: 30 }, internal.images.cleanupOrphans)

export default crons
