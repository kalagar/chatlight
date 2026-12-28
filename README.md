# Chatlight

Shows your YouTube live chat on stream, beautifully animated. Click a message in YouTube and it flies out of the chat and becomes big on screen, so everyone can see which one you are answering.

**[Try the live demo](https://kalagar.github.io/chatlight/)**: click any message, nothing to install.

![A viewer's question shown large in front of the streamer, with the live chat in English and Persian on the right](docs/preview.png)

*The overlay with sample messages over an illustrated camera scene.*

- Persian, English and mixed text, each in the right direction
- Profile photos, channel emoji and gold Super Chats
- Messages deleted by you or your moderators also leave the stream
- No server, YouTube API key or build step

## Requirements

- OBS Studio 28 or newer (made with 33 on macOS)
- Google Chrome 116 or newer
- Optional: the [Vazirmatn](https://github.com/rastikerdar/vazirmatn) font installed on your computer. Otherwise it loads from Google Fonts.

## Set up once

1. **Get the files:** clone this repository, or [download it](https://github.com/kalagar/chatlight/archive/refs/heads/master.zip) and unzip it, to a folder you will keep.
2. **OBS:** open **Tools → WebSocket Server Settings**, tick **Enable WebSocket server** and click **Apply**. Then click **Show Connect Info** and copy the password.
3. **Chrome:** open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose the `extension` folder.
4. Click the **Chatlight** extension icon, paste the password and click **Save and connect**. It should say "Connected to OBS".
5. **OBS:** in your scene, add a **Browser** source. Tick **Local file**, choose `overlay.html`, and set the size to **1920 × 1080**. Keep it above your camera in the source list.

## Test without going live

Open OBS, click the extension icon and press **Play test in OBS**. Sample messages play over your scene for about 30 seconds, then disappear. If you are live, viewers see them too.

To preview only the design, open `overlay.html` in Chrome.

## Every stream

1. Open OBS first, then your live chat in its own window: **⋮ → Pop out chat**.
2. Choose **Live chat** at the top of that window. **Top chat** hides some messages.
3. Click a message to make it big. Click it again, or press **Clear**, to remove it.

Keep the chat window visible and scrolled to the bottom. YouTube pauses the chat when it is hidden or scrolled up.

## Troubleshooting

| Problem | Fix |
|---|---|
| "Not connected to OBS" or `ERR_CONNECTION_REFUSED` | Open OBS and check that its WebSocket server is on. The extension reconnects within about 20 seconds. |
| "Wrong OBS password" | Copy the password again from **Show Connect Info** in OBS. |
| No status label in the chat window | Pop the chat out into its own window, then reload it. |
| New messages stop appearing | Make the chat window visible and scroll to the bottom. |
| Connected, but nothing shows in OBS | Check that the Browser source is in the current scene and on top, then refresh it. |
| Everything stopped after a YouTube redesign | Update the element names in `extension/content.js`. |

## How it works

```
YouTube chat window → content.js → background.js → OBS WebSocket → Browser source (overlay.html)
```

| File | Job |
|---|---|
| `extension/content.js` | Reads new messages, handles clicks and shows the status label |
| `extension/background.js` | Signs in to OBS, forwards events and plays the test |
| `extension/popup.html`, `popup.js` | Password, port and test button |
| `overlay.html` | The design and animation, plus the preview with sample messages |
| `index.html` | The [project page](https://kalagar.github.io/chatlight/), which embeds that preview |

Events reach the overlay through the `emit_event` request that OBS's built-in browser plugin provides. The OBS password is stored only in Chrome's extension storage on your computer, never in this repository.

After changing a file in `extension/`, reload the extension on `chrome://extensions` and reopen the chat window. After changing `overlay.html`, refresh the Browser source in OBS.

## Not supported yet

New memberships, gifts and Super Stickers.

## License

[MIT](LICENSE)
