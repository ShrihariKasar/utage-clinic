import json
import os
import re
import urllib.error
import urllib.request


# Multilingual symptom dictionary: (key, regex_list, en_label, mr_label, hi_label)
SYMPTOM_RULES = [
    (
        'speech_delay',
        [
            r'\bspeech delay\b',
            r'\bdelayed speech\b',
            r'\bnot speaking\b',
            r'बोलण्यात उशीर',
            r'उशिरा बोल',
            r'बोलत नाही',
            r'बोलने में देरी',
            r'देर से बोल',
            r'नहीं बोलत',
            r'\bbolat nahi\b',
            r'\bbolnyat ushir\b',
            r'\bbolne me deri\b',
        ],
        'Speech Delay',
        'बोलण्यात उशीर (Speech Delay)',
        'बोलने में देरी (Speech Delay)',
    ),
    (
        'eye_contact',
        [
            r'\beye contact\b',
            r'डोळ्यांत बघत नाही',
            r'नजर मिळवत नाही',
            r'आँख नहीं मिला',
            r'नजरें नहीं मिला',
            r'\bdolyat baghat nahi\b',
            r'\baankh nahi milata\b',
        ],
        'Limited Eye Contact',
        'नजर न मिळवणे (Limited Eye Contact)',
        'आँखें न मिलाना (Limited Eye Contact)',
    ),
    (
        'hyperactivity',
        [
            r'\bhyperactiv(?:e|ity)\b',
            r'\bimpulsiv(?:e|ity)\b',
            r'\brestless(?:ness)?\b',
            r'अतिचंचल',
            r'चंचल',
            r'शांत बसत नाही',
            r'एक जगह नहीं बैठ',
            r'बहुत चंचल',
            r'\bchanchal\b',
        ],
        'Hyperactivity / Restlessness',
        'अतिचंचलपणा (Hyperactivity)',
        'अतिचंचलता (Hyperactivity)',
    ),
    (
        'attention',
        [
            r'\battention\b',
            r'\bfocus\b',
            r'\badhd\b',
            r'लक्ष देत नाही',
            r'एकाग्रता',
            r'ध्यान नहीं देत',
            r'ध्यान केंद्रित',
        ],
        'Attention / Focus Difficulty',
        'लक्ष केंद्रित न होणे (Attention Issue)',
        'ध्यान केंद्रित न होना (Attention Issue)',
    ),
    (
        'sensory',
        [
            r'\bsensory\b',
            r'आवाजाची भीती',
            r'कान झाकतो',
            r'संवेदनशील',
            r'आवाज से डर',
            r'कान बंद कर',
            r'संवेदी',
        ],
        'Sensory Sensitivity',
        'संवेदनशीलता (Sensory Sensitivity)',
        'संवेदी संवेदनशीलता (Sensory Sensitivity)',
    ),
    (
        'behavior',
        [
            r'\bbehavio(?:u)?r(?:al)?\b',
            r'\btantrum(?:s)?\b',
            r'\bautism\b',
            r'\basd\b',
            r'चिडचिड',
            r'राग येतो',
            r'चिड़चिड़ा',
            r'गुस्सा',
            r'जिद',
            r'\bchidchid\b',
        ],
        'Behavioral / Tantrum Concerns',
        'चिडचिड व वर्तणूक तक्रार',
        'चिड़चिड़ापन और व्यवहार संबंधी चिंता',
    ),
    (
        'sleep',
        [r'\bsleep(?:ing|less)?\b', r'झोप', r'नींद', r'\bzop\b', r'\bneend\b'],
        'Sleep Pattern Issue',
        'झोपेची तक्रार',
        'नींद की समस्या',
    ),
    (
        'appetite',
        [r'\bappetite\b', r'भूक', r'जेवत नाही', r'भूख', r'खाता नहीं'],
        'Appetite Concern',
        'भुकेची तक्रार',
        'भूख की कमी',
    ),
    (
        'fever',
        [r'\bfever\b', r'ताप', r'बुखार', r'\btaap\b', r'\bbukhar\b'],
        'Fever',
        'ताप (Fever)',
        'बुखार (Fever)',
    ),
    (
        'cough_cold',
        [r'\bcough\b', r'\bcold\b', r'खोकला', r'सर्दी', r'खांसी', r'जुकाम'],
        'Cough & Cold',
        'खोकला व सर्दी',
        'खांसी और जुकाम',
    ),
]

THERAPY_RULES = [
    (
        'speech_therapy',
        [r'\bspeech therapy\b', r'स्पीच थेरपी', r'स्पीच थेरेपी', r'बोलण्याची थेरपी'],
        'Speech Therapy',
        'स्पीच थेरपी (Speech Therapy)',
        'स्पीच थेरेपी (Speech Therapy)',
    ),
    (
        'occupational_therapy',
        [r'\boccupational therapy\b', r'ऑक्युपेशनल थेरपी', r'ऑक्यूपेशनल थेरेपी'],
        'Occupational Therapy',
        'ऑक्युपेशनल थेरपी (Occupational Therapy)',
        'ऑक्यूपेशनल थेरेपी (Occupational Therapy)',
    ),
    (
        'behavior_therapy',
        [
            r'\bbehavio(?:u)?r(?:al)? modification therapy\b',
            r'\bbehavio(?:u)?r(?:al)? therapy\b',
            r'बिहेविअर थेरपी',
            r'वर्तणूक थेरपी',
            r'व्यवहार थेरेपी',
        ],
        'Behaviour Modification Therapy',
        'बिहेविअर थेरपी (Behaviour Therapy)',
        'व्यवहार थेरेपी (Behaviour Therapy)',
    ),
    (
        'sensory_integration',
        [r'\bsensory integration\b', r'सेन्सरी इंटिग्रेशन', r'सेंसरी इंटीग्रेशन'],
        'Sensory Integration',
        'सेन्सरी इंटिग्रेशन',
        'सेंसरी इंटीग्रेशन',
    ),
    (
        'home_exercises',
        [r'\bhome exercise(?:s)?\b', r'घरगुती व्यायाम', r'घरी सराव', r'घर पर अभ्यास'],
        'Home Therapy Exercises',
        'घरी सराव व व्यायाम',
        'घर पर नियमित अभ्यास',
    ),
]

MED_REGEX = re.compile(
    r'\b[a-zA-Z0-9\-]+\s+\d+(?:\.\d+)?\s?(?:mg|ml|mcg|drops|tablet(?:s)?|syrup)\b',
    re.IGNORECASE,
)

DURATION_REGEX = re.compile(
    r'(?:\b(?:since|for|past|last|over)\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve)\s+'
    r'(?:day|days|week|weeks|month|months|year|years)\b'
    r'|\d+\s*(?:दिवस|दिवसांपासून|आठवडे|आठवड्यांपासून|महिने|महिन्यांपासून|वर्ष|वर्षांपासून)'
    r'|\d+\s*(?:दिन|दिनों से|हफ्ते|सप्ताह|महीने|महीनों से|साल))',
    re.IGNORECASE,
)

FOLLOW_UP_REGEX = re.compile(
    r'(?:(?:follow[- ]?up|review|revisit|come back|next visit|after|in)\s+'
    r'(?:after\s+|in\s+)?(?:\d+|one|two|three|four|six)\s+(?:day|days|week|weeks|month|months)'
    r'|\d+\s*(?:दिवसांनी|आठवड्यांनी|महिन्यांनी|दिन बाद|हफ्ते बाद|सप्ताह बाद|महीने बाद))',
    re.IGNORECASE,
)

VITAL_PATTERNS = [
    ('BP', re.compile(r'\b(?:bp|blood pressure|रक्तदाब)\s*(?:is|of|:)?\s*(\d{2,3}\s*/\s*\d{2,3})\b', re.IGNORECASE)),
    ('Temp', re.compile(r'\b(?:temp|temperature|ताप|बुखार)\s*(?:is|of|:)?\s*(\d{2,3}(?:\.\d)?\s*°?\s*[fc]?)\b', re.IGNORECASE)),
    ('SpO2', re.compile(r'\b(?:spo2|oxygen)\s*(?:is|of|:)?\s*(\d{2,3}\s*%)\b', re.IGNORECASE)),
    ('Pulse', re.compile(r'\b(?:pulse|heart rate|hr)\s*(?:is|of|:)?\s*(\d{2,3}\s*(?:bpm)?)\b', re.IGNORECASE)),
    ('Weight', re.compile(r'\b(?:weight|wt|वजन)\s*(?:is|of|:)?\s*(\d{1,3}(?:\.\d)?\s*(?:kg|g))\b', re.IGNORECASE)),
]


def _detect_language(transcript: str) -> str:
    has_devanagari = bool(re.search(r'[\u0900-\u097F]', transcript))
    has_english = bool(re.search(r'[A-Za-z]{3,}', transcript))

    marathi_markers = [
        'आहे', 'नाही', 'बोलत', 'त्याला', 'तिला', 'उशीर', 'झोप', 'दिवसांपासून',
        'महिन्यांपासून', 'आठवड्यांनी', 'तपासणी', 'आणि', 'होते', 'घ्या', 'करा',
        'bolat', 'ahe', 'nahi', 'ushir',
    ]
    hindi_markers = [
        'है', 'नहीं', 'रहा', 'रही', 'बोलने', 'उसको', 'महीने से', 'हफ्ते',
        'और', 'किया', 'करें', 'दिखाएं', 'समस्या', 'दवा', 'क्योंकि',
        'hai', 'nahi', 'bolne', 'raha',
    ]
    lower = transcript.lower()
    mr_score = sum(1 for w in marathi_markers if w in lower)
    hi_score = sum(1 for w in hindi_markers if w in lower)

    if has_devanagari and has_english:
        if mr_score > hi_score:
            return 'Marathi & English'
        if hi_score > mr_score:
            return 'Hindi & English'
        return 'Multilingual (EN / MR / HI)'
    if has_devanagari:
        if mr_score >= hi_score and mr_score > 0:
            return 'Marathi'
        if hi_score > mr_score:
            return 'Hindi'
        return 'Marathi / Hindi'
    if mr_score > 0 and hi_score == 0:
        return 'Marathi (Romanized)'
    if hi_score > 0 and mr_score == 0:
        return 'Hindi (Romanized)'
    return 'English'


def _extract_gemini_summary(transcript: str, patient_context: dict) -> dict | None:
    api_key = os.environ.get('GEMINI_API_KEY', '').strip()
    if not api_key:
        return None

    prompt = (
        'You are a multilingual clinical scribe AI for UtageHealthCare. '
        'The conversation may be in English, Marathi, Hindi, or mixed. '
        'Analyze the conversation strictly without inventing facts not present in the transcript. '
        'Return ONLY valid JSON with keys: '
        'detected_language (string), '
        'concise_summary (string in English), '
        'chief_complaints (array of strings), '
        'duration_and_history (array of strings), '
        'vitals_and_observations (array of strings), '
        'medications_and_therapy (array of strings), '
        'follow_up_plan (string), '
        'key_qa_highlights (array of strings), '
        'suggested_clinical_note (string), '
        'multilingual_summaries (object with keys "en", "mr", "hi", where each value has: '
        'concise_summary, complaints (array), therapies (array), follow_up, soap_note).\n\n'
        f'Patient Context: {json.dumps(patient_context)}\n'
        f'Transcript:\n{transcript}'
    )
    url = (
        'https://generativelanguage.googleapis.com/v1beta/models/'
        f'gemini-2.0-flash:generateContent?key={api_key}'
    )
    payload = {
        'contents': [{'parts': [{'text': prompt}]}],
        'generationConfig': {'responseMimeType': 'application/json', 'temperature': 0.1},
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode('utf-8'),
        headers={'Content-Type': 'application/json'},
        method='POST',
    )
    try:
        with urllib.request.urlopen(req, timeout=18) as resp:
            body = json.loads(resp.read().decode('utf-8'))
        text = body['candidates'][0]['content']['parts'][0]['text']
        parsed = json.loads(text)
        parsed['engine'] = 'gemini-ai'
        return parsed
    except (urllib.error.URLError, KeyError, IndexError, json.JSONDecodeError, TimeoutError):
        return None


def _extract_openai_summary(transcript: str, patient_context: dict) -> dict | None:
    api_key = os.environ.get('OPENAI_API_KEY', '').strip()
    if not api_key:
        return None

    prompt = (
        'The transcript may be in English, Marathi, Hindi, or mixed. '
        'Analyze strictly without fabricating unstated facts and generate summaries in all 3 languages (en, mr, hi). '
        'Return JSON with keys: detected_language, concise_summary, chief_complaints (list), '
        'duration_and_history (list), vitals_and_observations (list), medications_and_therapy (list), '
        'follow_up_plan (string), key_qa_highlights (list), suggested_clinical_note (string), '
        'multilingual_summaries ({en, mr, hi} each with concise_summary, complaints, therapies, follow_up, soap_note).\n\n'
        f'Patient Context: {json.dumps(patient_context)}\n'
        f'Transcript:\n{transcript}'
    )
    payload = {
        'model': 'gpt-4o-mini',
        'response_format': {'type': 'json_object'},
        'temperature': 0.1,
        'messages': [
            {'role': 'system', 'content': 'You are a trilingual (EN/MR/HI) clinical documentation assistant.'},
            {'role': 'user', 'content': prompt},
        ],
    }
    req = urllib.request.Request(
        'https://api.openai.com/v1/chat/completions',
        data=json.dumps(payload).encode('utf-8'),
        headers={
            'Content-Type': 'application/json',
            'Authorization': f'Bearer {api_key}',
        },
        method='POST',
    )
    try:
        with urllib.request.urlopen(req, timeout=18) as resp:
            body = json.loads(resp.read().decode('utf-8'))
        parsed = json.loads(body['choices'][0]['message']['content'])
        parsed['engine'] = 'openai-ai'
        return parsed
    except (urllib.error.URLError, KeyError, IndexError, json.JSONDecodeError, TimeoutError):
        return None


def _unique_preserve_order(items: list[str]) -> list[str]:
    seen = set()
    result = []
    for item in items:
        norm = item.strip()
        key = norm.lower()
        if norm and key not in seen:
            seen.add(key)
            result.append(norm)
    return result


def _clinical_nlp_summary(transcript: str, patient_context: dict) -> dict:
    clean_text = ' '.join(transcript.strip().split())
    raw_lines = [line.strip() for line in transcript.splitlines() if line.strip()]
    sentences = [
        s.strip()
        for s in re.split(r'(?<=[.!?।])\s+|\n+', transcript.strip())
        if s.strip()
    ]

    detected_language = _detect_language(transcript)

    # 1. Extract multilingual complaints
    complaints_en, complaints_mr, complaints_hi = [], [], []
    for _, patterns, en_lbl, mr_lbl, hi_lbl in SYMPTOM_RULES:
        if any(re.search(pat, clean_text, flags=re.IGNORECASE) for pat in patterns):
            complaints_en.append(en_lbl)
            complaints_mr.append(mr_lbl)
            complaints_hi.append(hi_lbl)

    # 2. Extract duration expressions
    durations = _unique_preserve_order(DURATION_REGEX.findall(clean_text))

    # 3. Extract vitals / observations
    vitals = []
    for label, regex in VITAL_PATTERNS:
        for m in regex.findall(clean_text):
            vitals.append(f'{label}: {m.strip()}')
    if not vitals:
        obs_sentences = [
            s for s in sentences
            if re.search(r'\b(?:observed|alert|responsive|cooperative|improving|stable)\b|सुधारणा|स्थिर|सुधार|ठीक', s, re.I)
        ]
        vitals.extend(obs_sentences[:2])
    vitals = _unique_preserve_order(vitals)

    # 4. Extract therapies & medications
    therapies_en, therapies_mr, therapies_hi = [], [], []
    for _, patterns, en_lbl, mr_lbl, hi_lbl in THERAPY_RULES:
        if any(re.search(pat, clean_text, flags=re.IGNORECASE) for pat in patterns):
            therapies_en.append(en_lbl)
            therapies_mr.append(mr_lbl)
            therapies_hi.append(hi_lbl)

    for med in _unique_preserve_order(MED_REGEX.findall(clean_text)):
        formatted_med = med.strip().title()
        therapies_en.append(formatted_med)
        therapies_mr.append(formatted_med)
        therapies_hi.append(formatted_med)

    # 5. Follow-up timing
    follow_matches = FOLLOW_UP_REGEX.findall(clean_text)
    follow_phrase = follow_matches[-1].strip() if follow_matches else ''

    follow_en = (
        f'Follow-up scheduled ({follow_phrase}).'
        if follow_phrase
        else 'Continue care plan and schedule routine follow-up.'
    )
    follow_mr = (
        f'पुढील तपासणी: {follow_phrase}.'
        if follow_phrase
        else 'सुचवलेला उपचार व सराव सुरू ठेवा आणि नियमित तपासणीसाठी या.'
    )
    follow_hi = (
        f'अगली जांच / फॉलो-अप: {follow_phrase}.'
        if follow_phrase
        else 'सुझाई गई थेरेपी और अभ्यास जारी रखें तथा नियमित फॉलो-अप के लिए आएं।'
    )

    patient_name = patient_context.get('patient_name', 'Patient')
    age = patient_context.get('age', '')
    gender = patient_context.get('gender', '')
    purpose = patient_context.get('purpose', '') or 'Developmental Assessment'

    c_en = ', '.join(complaints_en) if complaints_en else purpose
    c_mr = ', '.join(complaints_mr) if complaints_mr else purpose
    c_hi = ', '.join(complaints_hi) if complaints_hi else purpose

    t_en = ', '.join(therapies_en) if therapies_en else 'Supportive Care'
    t_mr = ', '.join(therapies_mr) if therapies_mr else 'नियमित काळजी व मार्गदर्शन'
    t_hi = ', '.join(therapies_hi) if therapies_hi else 'सहायक देखभाल और मार्गदर्शन'

    dur_str = f" ({', '.join(durations[:2])})" if durations else ''

    summary_en = (
        f'{patient_name} ({age} yrs, {gender}) consultation focused on {c_en}{dur_str}. '
        f'Recommended plan: {t_en}. {follow_en}'
    )
    summary_mr = (
        f'{patient_name} ({age} वर्षे) यांच्या तपासणीत {c_mr}{dur_str} याबाबत चर्चा झाली. '
        f'सुचवलेला उपचार: {t_mr}. {follow_mr}'
    )
    summary_hi = (
        f'{patient_name} ({age} वर्ष) के परामर्श में {c_hi}{dur_str} पर चर्चा की गई। '
        f'सुझाया गया उपचार: {t_hi}. {follow_hi}'
    )

    soap_en = (
        f'S (Subjective): {c_en}{dur_str}.\n'
        f"O (Objective): {', '.join(vitals) if vitals else 'Clinically assessed during consultation.'}\n"
        f'A (Assessment): {purpose}.\n'
        f'P (Plan): {t_en} | {follow_en}'
    )
    soap_mr = (
        f'तक्रारी (Subjective): {c_mr}{dur_str}.\n'
        f"निरीक्षण (Objective): {', '.join(vitals) if vitals else 'तपासणी दरम्यान स्थिती स्थिर आहे.'}\n"
        f'निदान (Assessment): {purpose}.\n'
        f'उपचार योजना (Plan): {t_mr} | {follow_mr}'
    )
    soap_hi = (
        f'लक्षण (Subjective): {c_hi}{dur_str}.\n'
        f"जांच (Objective): {', '.join(vitals) if vitals else 'परामर्श के दौरान स्थिति स्थिर पाई गई।'}\n"
        f'आकलन (Assessment): {purpose}.\n'
        f'उपचार योजना (Plan): {t_hi} | {follow_hi}'
    )

    highlights = [line for line in raw_lines[:6] if ':' in line] or sentences[:4]

    return {
        'engine': 'clinical-ai-scribe',
        'detected_language': detected_language,
        'concise_summary': summary_en,
        'chief_complaints': complaints_en or ([purpose] if purpose else []),
        'duration_and_history': durations,
        'vitals_and_observations': vitals,
        'medications_and_therapy': therapies_en,
        'follow_up_plan': follow_en,
        'key_qa_highlights': highlights,
        'suggested_clinical_note': soap_en,
        'multilingual_summaries': {
            'en': {
                'language_label': 'English',
                'concise_summary': summary_en,
                'complaints': complaints_en or ([purpose] if purpose else []),
                'therapies': therapies_en,
                'follow_up': follow_en,
                'soap_note': soap_en,
            },
            'mr': {
                'language_label': 'मराठी (Marathi)',
                'concise_summary': summary_mr,
                'complaints': complaints_mr or ([purpose] if purpose else []),
                'therapies': therapies_mr,
                'follow_up': follow_mr,
                'soap_note': soap_mr,
            },
            'hi': {
                'language_label': 'हिंदी (Hindi)',
                'concise_summary': summary_hi,
                'complaints': complaints_hi or ([purpose] if purpose else []),
                'therapies': therapies_hi,
                'follow_up': follow_hi,
                'soap_note': soap_hi,
            },
        },
    }


def summarize_conversation(transcript: str, patient_context: dict) -> dict:
    """Generate structured trilingual (EN/MR/HI) summary from doctor-patient transcript."""
    if not transcript or not transcript.strip():
        raise ValueError('Conversation transcript cannot be empty.')

    for extractor in (_extract_gemini_summary, _extract_openai_summary):
        result = extractor(transcript, patient_context)
        if result:
            return result

    return _clinical_nlp_summary(transcript, patient_context)
