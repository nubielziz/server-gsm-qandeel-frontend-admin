// Reads a multipart request by hand: the part named `file` and the text parts. `request.formData()` cannot be used in the test environment: the
// browser's FormData and File (jsdom) are not the ones the request implementation knows, so they reach the mock as an empty part.
// The part's type and bytes come out here either way; only a real browser sends the bytes in full.

/** What a multipart request holds: its `file` part (declared type and bytes, or `null`) and its text parts by name. */
export type MultipartForm = {
  file: { type: string; bytes: Uint8Array } | null;
  fields: Record<string, string>;
};

/** Splits a multipart request into its `file` part and its text parts. A request that is not multipart gives no file and no fields. */
export async function multipartOf(request: Request): Promise<MultipartForm> {
  const form: MultipartForm = { file: null, fields: {} };
  const boundary = /boundary=([^;]+)/i
    .exec(request.headers.get('content-type') ?? '')?.[1]
    ?.replace(/^"|"$/g, '');
  if (!boundary) return form;
  const bytes = new Uint8Array(await request.arrayBuffer());
  // latin1 maps one character to one byte, so an index in the text is an index in the bytes.
  const text = new TextDecoder('latin1').decode(bytes);
  const delimiter = `--${boundary}`;
  let at = 0;
  for (const part of text.split(delimiter)) {
    const start = at;
    at += part.length + delimiter.length;
    const split = part.indexOf('\r\n\r\n');
    if (split < 0) continue;
    const head = part.slice(0, split);
    const name = /;\s*name="([^"]*)"/i.exec(head)?.[1];
    if (name === undefined) continue;
    const from = start + split + 4;
    const to = Math.max(from, start + part.length - (part.endsWith('\r\n') ? 2 : 0));
    if (name === 'file') {
      const type = /content-type:\s*([^\r\n]+)/i.exec(head)?.[1]?.trim() ?? '';
      form.file ??= { type, bytes: bytes.slice(from, to) };
    } else if (!/filename=/i.test(head)) {
      form.fields[name] = new TextDecoder().decode(bytes.slice(from, to));
    }
  }
  return form;
}

/** The `file` part of a multipart request: its declared type and its bytes. `null` when there is none. */
export async function filePartOf(request: Request): Promise<MultipartForm['file']> {
  return (await multipartOf(request)).file;
}
