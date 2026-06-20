// Encodes the entire project into a URL-safe base64 string
// so viewers can load it without any backend.

export function generateShareData(project) {
  // Strip the heavy modelData — only keep metadata and parts
  const sharePayload = {
    projectName: project.projectName,
    studentName: project.studentName,
    description: project.description || '',
    modelType:   project.modelType,
    modelUrl:    project.modelUrl,
    modelName:   project.modelName,
    templateId:  project.templateId,
    partHints:   project.partHints || [],
    parts:       project.parts || [],
    qna:         project.qna   || [],
  };

  try {
    const json    = JSON.stringify(sharePayload);
    const encoded = btoa(unescape(encodeURIComponent(json)));
    return encoded;
  } catch (err) {
    console.error('Share encode failed:', err);
    return null;
  }
}

export function decodeShareData(encoded) {
  try {
    const json = decodeURIComponent(escape(atob(encoded)));
    return JSON.parse(json);
  } catch (err) {
    console.error('Share decode failed:', err);
    return null;
  }
}

export function buildShareUrl(baseUrl, encoded, mode = 'gesture') {
  return `${baseUrl}/viewer.html?data=${encoded}&mode=${mode}`;
}

export function generateQRCodeUrl(text) {
  // Uses Google Charts QR API — free, no key needed
  const encoded = encodeURIComponent(text);
  return `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encoded}`;
}