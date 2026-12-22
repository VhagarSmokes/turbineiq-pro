# Publish TurbineIQ

The [public dashboard](https://turbineiq-mg-2a7e6.fluffypaver5.chatgpt.site) runs in the browser. The Python service is separate and stays local by default.

## From a clean checkout

1. Run `python setup_assets.py` to download and verify the model and browser files.
2. Run `python standalone.py` to refresh `offline.html` after changing the browser UI.
3. For a manual static deployment, upload the contents of `public/` only. Keep the directory structure intact.

For Vercel, import the repository root with the Other preset. The included configuration restores assets with Python 3 and publishes `public/`. Leave the build settings at their repository defaults.

Test case 58 and the Scenario lab in a private window before sharing a new URL. For a voice call, use a domain-restricted public key and an assistant ID. See [voice setup](VOICE.md).
