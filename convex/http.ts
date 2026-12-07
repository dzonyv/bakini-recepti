import { httpRouter } from "convex/server"

import { uploadPreflight, uploadRecipeImage } from "./images"

const http = httpRouter()

// Recipe photos: the only way into file storage (ADR 0021).
http.route({ path: "/images/upload", method: "POST", handler: uploadRecipeImage })

http.route({ path: "/images/upload", method: "OPTIONS", handler: uploadPreflight })

export default http
