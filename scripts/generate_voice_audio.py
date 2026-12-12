#!/usr/bin/env python3
"""
Batch-generate bilingual MP3 voiceover clips for LabCraft from src/data/voiceScripts.ts
into public/audio/{ar,en}/{cueId}.mp3 using Microsoft Edge Neural TTS (edge-tts).

Usage:
    pip install edge-tts
    python3 scripts/generate_voice_audio.py            # generate missing MP3s
    python3 scripts/generate_voice_audio.py --force    # regenerate all MP3s
    python3 scripts/generate_voice_audio.py --dry-run  # verify parsed cues without generating
"""

import asyncio
import re
import sys
from pathlib import Path

# مسار ملف النصوص ومجلد الإخراج
SCRIPTS_FILE = Path("src/data/voiceScripts.ts")
OUTPUT_DIR = Path("public/audio")

# الأصوات الاحترافية (صوت أنثوي عربي فصيح واضح: ar-SA-ZariyahNeural)
VOICES = {
    "ar": "ar-SA-ZariyahNeural",
    "en": "en-US-AndrewNeural",
}

RATE = "-4%"        # سرعة هادئة وواضحة للشرح العلمي
MAX_CONCURRENT = 4  # عدد الملفات المتولدة بالتوازي لتجنب الحظر


def parse_voice_scripts(ts_path: Path) -> dict[str, dict[str, str]]:
    """استخراج جميع المفاتيح والنصوص العربية والإنجليزية من voiceScripts.ts
    يدعم البنية المتداخلة { id, category, text: { ar, en } } وكذلك البنية المباشرة { ar, en }.
    """
    if not ts_path.exists():
        print(f"❌ لم يتم العثور على الملف: {ts_path}")
        sys.exit(1)

    content = ts_path.read_text(encoding="utf-8")
    # إزالة التعليقات
    content = re.sub(r"//.*?$", "", content, flags=re.MULTILINE)
    content = re.sub(r"/\*.*?\*/", "", content, flags=re.DOTALL)

    lang_pattern = re.compile(
        r"""\b(ar|en)\s*:\s*(['"`])((?:\\.|(?!\2).)*)\2""",
        re.DOTALL,
    )

    cues: dict[str, dict[str, str]] = {}

    # 1) البنية المتداخلة في LabCraft:
    #    'cue_id': { id: 'cue_id', category: '...', text: { ar: '...', en: '...' } }
    nested_pattern = re.compile(
        r"""['"]?([a-zA-Z0-9_\-\.]+)['"]?\s*:\s*\{[^{}]*?\btext\s*:\s*\{([^{}]+)\}""",
        re.DOTALL,
    )
    for match in nested_pattern.finditer(content):
        cue_id = match.group(1)
        body = match.group(2)
        langs: dict[str, str] = {}
        for l_match in lang_pattern.finditer(body):
            lang_code = l_match.group(1)
            text = (
                l_match.group(3)
                .replace("\\n", " ")
                .replace("\\'", "'")
                .replace('\\"', '"')
                .strip()
            )
            if text:
                langs[lang_code] = text
        if "ar" in langs or "en" in langs:
            cues[cue_id] = langs

    # 2) دعم احتياطي للبنية المسطحة: 'cue_id': { ar: '...', en: '...' }
    if not cues:
        flat_pattern = re.compile(
            r"""['"]?([a-zA-Z0-9_\-\.]+)['"]?\s*:\s*\{([^{}]+)\}""",
            re.DOTALL,
        )
        for match in flat_pattern.finditer(content):
            cue_id = match.group(1)
            if cue_id == "text":
                continue
            body = match.group(2)
            langs = {}
            for l_match in lang_pattern.finditer(body):
                lang_code = l_match.group(1)
                text = (
                    l_match.group(3)
                    .replace("\\n", " ")
                    .replace("\\'", "'")
                    .replace('\\"', '"')
                    .strip()
                )
                if text:
                    langs[lang_code] = text
            if "ar" in langs or "en" in langs:
                cues[cue_id] = langs

    return cues


async def generate_one(
    edge_tts_mod,
    sem: asyncio.Semaphore,
    cue_id: str,
    lang: str,
    text: str,
    force: bool,
):
    out_folder = OUTPUT_DIR / lang
    out_folder.mkdir(parents=True, exist_ok=True)
    out_file = out_folder / f"{cue_id}.mp3"

    if out_file.exists() and not force:
        print(f"⏭️  موجود مسبقاً: {out_file}")
        return True

    async with sem:
        try:
            communicate = edge_tts_mod.Communicate(
                text=text, voice=VOICES[lang], rate=RATE
            )
            await communicate.save(str(out_file))
            print(f"✅ تم التوليد: {out_file}")
            return True
        except Exception as e:
            print(f"⚠️ خطأ في {out_file}: {e}")
            return False


async def main():
    force = "--force" in sys.argv
    dry_run = "--dry-run" in sys.argv
    cues = parse_voice_scripts(SCRIPTS_FILE)

    if not cues:
        print("⚠️ لم يتم العثور على نصوص مطابقة داخل voiceScripts.ts — تأكد من بنية الملف.")
        sys.exit(1)

    total_files = sum(len(langs) for langs in cues.values())
    print(f"🎙️ تم العثور على {len(cues)} جملة إرشادية ({total_files} ملف MP3 عربي وإنجليزي).")

    if dry_run:
        for idx, (cue_id, langs) in enumerate(list(cues.items())[:5], start=1):
            print(f"  {idx}. {cue_id} -> langs={list(langs.keys())}")
        print("✅ فحص الاستخراج ناجح (--dry-run).")
        return

    try:
        import edge_tts  # type: ignore
    except ImportError:
        print("❌ الحزمة edge-tts غير مثبّتة. ثبّتها عبر: pip install edge-tts")
        sys.exit(1)

    sem = asyncio.Semaphore(MAX_CONCURRENT)
    tasks = [
        generate_one(edge_tts, sem, cue_id, lang, text, force)
        for cue_id, langs in cues.items()
        for lang, text in langs.items()
    ]

    results = await asyncio.gather(*tasks)
    ok_count = sum(1 for r in results if r)
    print(
        f"\n🎉 اكتمل التوليد: {ok_count}/{len(results)} ملف صوتي داخل {OUTPUT_DIR}/"
    )
    if ok_count < len(results):
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(main())
