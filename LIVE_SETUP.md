# HerdCare live integrations

## What works on GitHub Pages

Open **Live integrations** in the navigation. A compatible Bluetooth Health Thermometer can send readings to an animal selected in the dialog. Browser and device support vary. The GPS tracker supports browser location and compatible Bluetooth GPS devices. The openFDA lookup searches real US veterinary adverse-event reports. Reports are not proof of causation or treatment recommendations.

Aashu can answer supported questions from records stored in the current browser. Existing sample profiles and readings are demonstration data. Enter actual animal records before relying on them.

## Run the optional AI service locally

GitHub Pages serves static files and cannot run the AI service. On a trusted computer with Node.js 20 or newer, clone this repository and run `npm install` in the repository folder. Set the environment variable `GEMINI_API_KEY` using your local environment, then run `npm start`. Open http://localhost:3000. The page detects the local service and uses it when configured. The optional `GEMINI_MODEL` environment variable selects a model available to your provider account.

Aashu sends chat messages and the selected animal's record context to the configured service and model provider when you ask a question. Use only records you are authorized to share. Provider usage may incur charges. Keep the API key in the service environment.

The included service listens only on the local computer. A public multi-user deployment needs a separately operated backend, account and record storage, access controls, service monitoring and a privacy review. Configure its HTTPS chat endpoint in **Live integrations** only after confirming its data handling.

## Remaining integrations

Browser storage is local to each browser. Shared records, real veterinary clinic verification, marketplace transactions, automatic calls and SMS, background tracking, and vendor-specific fitness wearables require separate service or device integrations. The photo checker is an experimental heuristic and has no validated diagnostic model. Do not use it to diagnose or prescribe.


## Pair two phones for movement tracking

1. Open HerdCare on the receiving device, choose GPS tracker, and save the fixed centre and radius.
2. Choose Pair another phone, then Create receiver offer. Copy the pairing text to the phone privately.
3. On the phone, open GPS tracker → Pair another phone. Paste the offer and choose Accept offer and create answer. Send the answer back privately.
4. On the receiver, paste the answer and choose Connect receiver with answer.
5. On the phone, choose Start sharing this phone’s location and grant location permission. Keep both pages open.
6. The receiver displays distance and direction from the centre, recent path, estimated speed, accuracy and boundary status. Disconnect to stop sharing.

This uses WebRTC over the internet with a public STUN service. Some networks cannot connect without a relay, which is not included. Pairing text may contain network addresses. The receiver keeps up to 100 fixes in local browser storage. Background tracking is not guaranteed. A phone generally cannot expose GPS as a Bluetooth peripheral to a browser. Compatible Bluetooth GPS devices can still be connected directly in GPS tracker.
