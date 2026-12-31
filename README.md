# 4:6 photo maker

Upload any photo and get back a 4:6 portrait JPEG under 2 MB. It runs entirely in the browser, so the photo never leaves the device.

## How it works

1. **Read.** The browser decodes the photo and applies the phone's rotation tag. HEIC is recognised from the file's first bytes, not its name.
2. **Crop.** It takes the largest 4:6 area, centred. A slider moves the crop if the centre cuts someone off.
3. **Compress.** The width is capped at 2400 px (4 x 6 inches at 600 dpi). JPEG quality then drops step by step from 0.92 to 0.70. If the file is still too big, the picture is made smaller. The limit is 2,000,000 bytes.

Small photos are never enlarged.

## A 10 MB sideways HEIC

- **Format:** Safari opens HEIC itself. Other browsers may not, so the page then loads a decoder ([heic-to](https://github.com/hoppergee/heic-to), LGPL-3.0) from a CDN. People uploading JPEGs never download it.
- **Rotation:** a HEIC file stores rotation in its own container, and the decoder applies it. Applying the EXIF tag as well would turn the photo twice, so the page doesn't.
- **Memory:** 10 MB on disk can be 48 megapixels, or about 190 MB once decoded. The page draws the crop straight onto a canvas of at most 2400 x 3600, because phones limit canvas size.
- **If it fails:** the user is told what went wrong and what to try.

For a real product I would decode on a server when the device runs out of memory, using short-lived private storage and signed links.

## Run and test

    python -m http.server 8000
    python test/run.py

The tests need Chrome, Pillow, numpy and an internet connection. They run 15 checks in headless Chrome, including a real HEIC file, a sideways JPEG and a 24 MB photo.

Not tested yet: a 10 MB HEIC straight from an iPhone, and Safari.

Built with Claude Code.
