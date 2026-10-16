import multer from "multer"
import path from "path"
import crypto from "crypto"

const storage = multer.diskStorage({
    destination:(req,file,callback)=>{
        callback(null,"src/uploads/")
    },

    filename:(req,file,callback)=>{
        const hash = crypto
        .randomBytes(8)
        .toString("hex")

        const extension = path.extname(
            file.originalname
        )

        callback(null,
            `${hash}-${Date.now()}${extension}`
        )
    }
})

const upload = multer({
    storage,limits:{
        fileSize: 2 * 1024 * 1024
    }
})

export default upload;