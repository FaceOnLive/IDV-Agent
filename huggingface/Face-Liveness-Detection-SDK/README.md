---
title: Face Liveness & Age
emoji: 🫣
colorFrom: yellow
colorTo: red
sdk: docker
app_port: 7860
pinned: false
license: other
short_description: Face liveness / anti-spoofing + age estimation, one image
tags:
  - face-liveness-detection
  - anti-spoofing
  - age-estimation
  - age-verification
  - biometrics
---

# FaceOnLive Face Liveness & Age — Online Demo

Free online demo of FaceOnLive passive face liveness detection (anti-spoofing) plus face-based age estimation for age-gating. One image, on-premise and on-device SDK.

[Website](https://faceonlive.com) · [Portal](https://solutions.faceonlive.si) · [API docs](https://solutions.faceonlive.si/docs) · [GitHub](https://github.com/FaceOnLive/Face-Liveness-Detection-SDK-Linux) · [All demos](https://huggingface.co/FaceOnLive)

## About

FaceOnLive face liveness detection is a passive presentation-attack detection (PAD) engine. It decides, from a single image, whether a face is a genuine live capture or a spoof — a printed photo, a photo or video shown on a screen, or a mask.

This Space is a thin frontend for the **FaceOnLive Identity API** (`api.faceonlive.si`). Images are sent to the Space's own backend, which forwards them to the API and adds the API key server-side — the key is never exposed in the browser.

## Run it on your own infrastructure

The same engine ships as an on-premise and on-device SDK for Linux, Windows, Android and iOS. Get a trial or a license on the [FaceOnLive website](https://faceonlive.com) or through the [solutions portal](https://solutions.faceonlive.si).
