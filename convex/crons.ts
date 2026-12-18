import { cronJobs } from "convex/server"

import { internal } from "./_generated/api"

const crons = cronJobs()

crons.daily("remove abandoned image uploads", { hourUTC: 2, minuteUTC: 30 }, internal.images.cleanupOrphans, {})

crons.daily("forget old image upload quota", { hourUTC: 2, minuteUTC: 40 }, internal.images.forgetOldUploads)

crons.daily("forget old AI usage", { hourUTC: 2, minuteUTC: 45 }, internal.aiDrafts.forgetOldUsage)

crons.daily("forget expired shared links", { hourUTC: 2, minuteUTC: 50 }, internal.shares.forgetExpired)

export default crons
