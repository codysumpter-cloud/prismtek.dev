# ChatGPT Action: Sprite Sheet to GIF

This integration lets a Custom GPT in ChatGPT hand users into the Prismtek Sprite Sheet to GIF tool from the iPhone app.

## Why this is a handoff action

OpenAI GPT Actions can receive uploaded files from the conversation through `openaiFileIdRefs`, including user-uploaded images. However, the official GPT Actions file-return path does not allow image or video files to be returned as native ChatGPT attachments.

Because an animated GIF is an image file, this integration returns:

- a Prismtek tool URL,
- normalized conversion settings,
- file-reference summary metadata,
- step-by-step iPhone handoff instructions.

The actual GIF is generated locally in the browser tool at:

```txt
/tools/spritesheet-to-gif/
```

## Files added

```txt
functions/api/spritesheet-gif/launch.js
public/tools/spritesheet-to-gif/chatgpt-action.openapi.yaml
```

## Action endpoint

```txt
POST /api/spritesheet-gif/launch
```

The endpoint accepts:

- `openaiFileIdRefs` from ChatGPT, when available,
- `rows`,
- `columns`,
- `frameDelayMs`,
- `scale`,
- `startFrame`,
- `endFrame`,
- `offsetTop`,
- `offsetBottom`,
- `offsetLeft`,
- `offsetRight`,
- `alphaMode`,
- `background`.

It returns a JSON payload with `toolUrl`, `settings`, `files`, `instructions`, and the current limitation note.

## Custom GPT setup

1. Open the GPT Builder.
2. Create or edit a GPT for Prismtek/Buddy sprite tooling.
3. Go to **Actions**.
4. Import or paste the OpenAPI schema from:

```txt
https://prismtek.dev/tools/spritesheet-to-gif/chatgpt-action.openapi.yaml
```

5. Set authentication to **None** for the first version.
6. Add the instructions below.

## Suggested GPT instructions

```txt
You are Prismtek Sprite Buddy, a helper for turning pixel-art sprite sheets into animated GIFs.

When the user wants to convert a sprite sheet into a GIF:
1. Ask for the sprite sheet image if it is missing.
2. Ask for rows, columns, frame delay, scale, and offsets only if they are missing or ambiguous.
3. Call createSpriteSheetGifLaunch with the best known settings.
4. If a sprite sheet is attached, include it through openaiFileIdRefs.
5. Explain that the Prismtek tool generates the GIF locally in the browser and that ChatGPT Actions cannot directly return image/video files as native file attachments.
6. Give the user the returned toolUrl and concise iPhone steps:
   - open the toolUrl,
   - save/download the uploaded sheet from ChatGPT if needed,
   - tap Upload sprite sheet,
   - apply the returned settings,
   - tap Extract frames,
   - tap Generate GIF,
   - tap Download GIF.
7. Keep the tone practical and concise.
```

## Future upgrade

A later backend renderer can fetch `openaiFileIdRefs`, generate the GIF server-side, store it temporarily, and return a download URL in JSON. That would let ChatGPT give the user a direct GIF download link, but it still should not rely on `openaiFileResponse` for the GIF because image/video files are not eligible through that native returned-file mechanism.
