# Voz da K1 (100% local, sem IA paga):
#  - ouvir (áudio -> texto): Vosk, modelo pequeno em português
#  - falar (texto -> áudio): voz neural Edge (natural, grátis) e, sem internet, Piper (local)
# Fica rodando junto com o robô e recebe pedidos em JSON, um por linha (stdin -> stdout).
import json
import os
import sys
import wave

from vosk import KaldiRecognizer, Model, SetLogLevel

SetLogLevel(-1)
VOSK = os.environ.get("VOSK_MODEL", os.path.join(os.path.dirname(__file__), "modelos", "vosk"))
PIPER = os.environ.get("PIPER_MODEL", os.path.join(os.path.dirname(__file__), "modelos", "voz.onnx"))
_stt = None
_tts = None


def ouvir(caminho_wav):
    global _stt
    if _stt is None:
        _stt = Model(VOSK)  # carrega só no primeiro áudio (economiza memória)
    partes = []
    with wave.open(caminho_wav, "rb") as wf:
        rec = KaldiRecognizer(_stt, wf.getframerate())
        while True:
            dados = wf.readframes(4000)
            if not dados:
                break
            if rec.AcceptWaveform(dados):
                partes.append(json.loads(rec.Result()).get("text", ""))
        partes.append(json.loads(rec.FinalResult()).get("text", ""))
    return " ".join(p for p in partes if p).strip()


VOZES = {"feminina": "pt-BR-FranciscaNeural", "masculina": "pt-BR-AntonioNeural", "thalita": "pt-BR-ThalitaMultilingualNeural"}


def falar_real(texto, caminho_mp3, voz):
    # voz neural (soa como gente de verdade). Precisa de internet; se falhar, usa a voz local (Piper)
    import asyncio
    import edge_tts
    com = edge_tts.Communicate(texto, VOZES.get(voz, VOZES["feminina"]), rate="+4%")
    asyncio.run(com.save(caminho_mp3))
    return caminho_mp3


def falar(texto, caminho_wav):
    global _tts
    if _tts is None:
        from piper import PiperVoice
        _tts = PiperVoice.load(PIPER)
    with wave.open(caminho_wav, "wb") as wf:
        _tts.synthesize_wav(texto, wf)
    return caminho_wav


for linha in sys.stdin:
    try:
        req = json.loads(linha)
    except Exception:
        continue
    resp = {"id": req.get("id")}
    try:
        if req.get("tipo") == "ouvir":
            resp["texto"] = ouvir(req["wav"])
        elif req.get("tipo") == "falar":
            try:
                resp["arquivo"] = falar_real(req["texto"], req["wav"][:-4] + ".mp3", req.get("voz") or "feminina")
            except Exception as e:
                sys.stderr.write("voz real falhou, usando a local: %s\n" % e)
                resp["arquivo"] = falar(req["texto"], req["wav"])
        resp["ok"] = True
    except Exception as e:  # nunca derruba o robô
        resp["ok"] = False
        resp["erro"] = str(e)
    sys.stdout.write(json.dumps(resp, ensure_ascii=False) + "\n")
    sys.stdout.flush()
