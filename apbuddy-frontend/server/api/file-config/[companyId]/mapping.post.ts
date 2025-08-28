import { H3Event } from 'h3'
import { ServerFile } from "nuxt-file-storage"

export default defineEventHandler(async (event: H3Event) => {
  // Get and validate companyId
  const companyId = event.context?.params?.companyId
  if (!companyId) {
    throw createError({
      statusCode: 400,
      message: 'Company ID is required'
    })
  }

  // Get and validate request body
  const { files, fileType } = await readBody<{ files: ServerFile[], fileType: string }>(event)
  if (!files?.length || !fileType) {
    throw createError({
      statusCode: 400,
      message: 'Files and fileType are required'
    })
  }

  try {
    for (const file of files) {
      const fileName = `${Date.now()}-${file.name}`
      await storeFileLocally(
        file,
        fileName,
        `/companies/${companyId}/mappings/${fileType}`
      )
    }

    return { 
      success: true,
      message: 'Files uploaded successfully' 
    }
  } catch (error: any) {
    throw createError({
      statusCode: 500,
      message: error.message || 'Failed to upload file'
    })
  }
})
