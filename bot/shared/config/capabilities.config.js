/**
 * Rumi Capabilities Configuration
 *
 * ⚠️ IMPORTANT: When adding new features to the bot, update this file!
 *
 * This config powers the capability detection system that helps users
 * understand what the bot can do.
 */

module.exports = {
  // Core capabilities list (update this when adding features!)
  capabilities: [
    {
      id: 'lesson_plans',
      name: {
        en: 'Lesson Plan Generation',
        ur: 'لیسن پلانز',
        ar: 'خطط الدروس',
        es: 'Planes de Lección',
        'pt-BR': 'Planos de Aula'
      },
      description: {
        en: 'Comprehensive, evidence-based lesson plans (9-section structure) in PDF format',
        ur: 'مکمل، شواہد پر مبنی لیسن پلانز (9 حصوں کی ساخت) PDF فارمیٹ میں',
        ar: 'خطط دروس شاملة قائمة على الأدلة (هيكل من 9 أقسام) بصيغة PDF',
        es: 'Planes de lección completos basados en evidencia (estructura de 9 secciones) en formato PDF',
        'pt-BR': 'Planos de aula completos e baseados em evidências (estrutura em 9 seções) em PDF'
      },
      howToUse: {
        en: 'Just describe your lesson topic and grade level',
        ur: 'بس اپنے لیسن کا موضوع اور گریڈ لیول بتائیں',
        ar: 'فقط صف موضوع الدرس ومستوى الصف',
        es: 'Solo describe el tema de tu lección y el nivel de grado',
        'pt-BR': 'É só descrever o tema da aula e o ano/série'
      },
      keywords: ['lesson plan', 'plan', 'teaching plan', 'لیسن پلان', 'منصوبة', 'خطة درس', 'plano de aula', 'planejamento']
    },
    {
      id: 'presentations',
      name: {
        en: 'Presentation Creation',
        ur: 'پریزنٹیشنز',
        ar: 'العروض التقديمية',
        es: 'Presentaciones',
        'pt-BR': 'Apresentações'
      },
      description: {
        en: 'Visual presentations on any educational topic',
        ur: 'کسی بھی تعلیمی موضوع پر بصری پریزنٹیشنز',
        ar: 'عروض تقديمية مرئية حول أي موضوع تعليمي',
        es: 'Presentaciones visuales sobre cualquier tema educativo',
        'pt-BR': 'Apresentações visuais sobre qualquer tema educacional'
      },
      howToUse: {
        en: 'Request a presentation on your desired topic',
        ur: 'اپنے مطلوبہ موضوع پر پریزنٹیشن کی درخواست کریں',
        ar: 'اطلب عرضاً تقديمياً حول الموضوع المطلوب',
        es: 'Solicita una presentación sobre el tema deseado',
        'pt-BR': 'Peça uma apresentação sobre o tema que você quiser'
      },
      keywords: ['presentation', 'slides', 'powerpoint', 'پریزنٹیشن', 'سلائیڈز', 'عرض تقديمي', 'apresentação', 'apresentacao']
    },
    {
      id: 'coaching',
      name: {
        en: 'Classroom Coaching',
        ur: 'کلاس روم کوچنگ',
        ar: 'التدريب الصفي',
        es: 'Coaching en el Aula',
        'pt-BR': 'Coaching em Sala de Aula'
      },
      description: {
        en: 'Observation feedback based on video/audio recordings, with reflective conversation',
        ur: 'ویڈیو/آڈیو ریکارڈنگز پر مبنی مشاہدے کی رائے، غور و فکر کی گفتگو کے ساتھ',
        ar: 'ملاحظات بناءً على تسجيلات الفيديو/الصوت، مع محادثة تأملية',
        es: 'Retroalimentación de observación basada en grabaciones de video/audio, con conversación reflexiva',
        'pt-BR': 'Devolutivas de observação a partir de gravações em vídeo/áudio, com uma conversa reflexiva'
      },
      howToUse: {
        en: 'Upload your classroom video or audio, plus lesson plan',
        ur: 'اپنی کلاس روم ویڈیو یا آڈیو، نیز لیسن پلان اپ لوڈ کریں',
        ar: 'قم بتحميل فيديو أو صوت الفصل الدراسي، بالإضافة إلى خطة الدرس',
        es: 'Sube tu video o audio del aula, más el plan de lección',
        'pt-BR': 'Envie o vídeo ou o áudio da sua aula, junto com o plano de aula'
      },
      keywords: ['coaching', 'coach', 'observation', 'feedback', 'کوچنگ', 'مشاہدہ', 'تدريب', 'ملاحظات', 'observação de aula', 'devolutiva']
    },
    {
      id: 'voice_support',
      name: {
        en: 'Voice Messages',
        ur: 'صوتی پیغامات',
        ar: 'الرسائل الصوتية',
        es: 'Mensajes de Voz',
        'pt-BR': 'Mensagens de Voz'
      },
      description: {
        en: 'Send and receive voice messages in Urdu, English, Arabic, and Spanish',
        ur: 'اردو، انگریزی، عربی اور ہسپانوی میں صوتی پیغامات بھیجیں اور وصول کریں',
        ar: 'إرسال واستقبال الرسائل الصوتية بالأردية والإنجليزية والعربية والإسبانية',
        es: 'Envía y recibe mensajes de voz en urdu, inglés, árabe y español',
        'pt-BR': 'Envie e receba mensagens de voz em português e em outros idiomas'
      },
      howToUse: {
        en: 'Just record and send a voice message!',
        ur: 'بس ایک صوتی پیغام ریکارڈ کریں اور بھیجیں!',
        ar: 'فقط سجّل وأرسل رسالة صوتية!',
        es: '¡Solo graba y envía un mensaje de voz!',
        'pt-BR': 'É só gravar e enviar uma mensagem de voz!'
      },
      keywords: ['voice', 'audio', 'speak', 'talk', 'آواز', 'بولیں', 'صوت', 'تحدث', 'voz', 'hablar', 'áudio', 'falar']
    },
    {
      id: 'text_support',
      name: {
        en: 'Text Messages',
        ur: 'تحریری پیغامات',
        ar: 'الرسائل النصية',
        es: 'Mensajes de Texto',
        'pt-BR': 'Mensagens de Texto'
      },
      description: {
        en: 'Full text-based interaction in multiple languages',
        ur: 'متعدد زبانوں میں مکمل تحریری تعامل',
        ar: 'تفاعل نصي كامل بلغات متعددة',
        es: 'Interacción completa basada en texto en varios idiomas',
        'pt-BR': 'Interação completa por texto em vários idiomas'
      },
      howToUse: {
        en: 'Type your message and I\'ll respond',
        ur: 'اپنا پیغام ٹائپ کریں اور میں جواب دوں گی',
        ar: 'اكتب رسالتك وسأجيب',
        es: 'Escribe tu mensaje y responderé',
        'pt-BR': 'Digite sua mensagem que eu respondo'
      },
      keywords: ['text', 'message', 'type', 'write', 'متن', 'ٹائپ', 'لکھیں', 'نص', 'اكتب', 'texto', 'escribir', 'escrever', 'digitar']
    },
    {
      id: 'ai_video_generation',
      name: {
        en: 'AI Video Generation',
        ur: 'AI ویڈیو بنانا',
        ar: 'إنشاء فيديو بالذكاء الاصطناعي',
        es: 'Generación de Video con IA',
        'pt-BR': 'Geração de Vídeo com IA'
      },
      description: {
        en: 'Create custom educational videos on any topic in any of 9 languages',
        ur: 'کسی بھی موضوع پر 9 زبانوں میں مخصوص تعلیمی ویڈیوز بنائیں',
        ar: 'إنشاء مقاطع فيديو تعليمية مخصصة حول أي موضوع بأي من 9 لغات',
        es: 'Crea videos educativos personalizados sobre cualquier tema en 9 idiomas',
        'pt-BR': 'Crie vídeos educativos personalizados sobre qualquer tema em 9 idiomas'
      },
      howToUse: {
        en: 'Type /video or say "make a video about [topic]"',
        ur: '/video ٹائپ کریں یا کہیں "ویڈیو بنائیں [موضوع] کے بارے میں"',
        ar: 'اكتب /video أو قل "اصنع فيديو عن [الموضوع]"',
        es: 'Escribe /video o di "haz un video sobre [tema]"',
        'pt-BR': 'Digite /video ou diga "faça um vídeo sobre [tema]"'
      },
      keywords: ['video', 'generate', 'create video', 'make video', 'ویڈیو', 'بنانا', 'فيديو', 'إنشاء', 'crear', 'generar', 'vídeo', 'criar vídeo']
    },
    {
      id: 'reading_assessment',
      name: {
        en: 'Reading Assessment',
        ur: 'ریڈنگ ٹیسٹ',
        ar: 'تقييم القراءة',
        es: 'Evaluación de Lectura',
        'pt-BR': 'Avaliação de Leitura'
      },
      description: {
        en: 'Test student reading fluency, pronunciation, and comprehension with detailed reports',
        ur: 'طلباء کی پڑھنے کی روانی، تلفظ اور فہم کی جانچ کریں تفصیلی رپورٹس کے ساتھ',
        ar: 'اختبار طلاقة قراءة الطلاب والنطق والفهم مع تقارير مفصلة',
        es: 'Evalúa la fluidez lectora, pronunciación y comprensión de los estudiantes con informes detallados',
        'pt-BR': 'Avalie a fluência leitora, a pronúncia e a compreensão de cada estudante, com relatórios detalhados'
      },
      howToUse: {
        en: 'Type /reading test to start a reading assessment',
        ur: '/reading test ٹائپ کریں',
        ar: 'اكتب /reading test لبدء التقييم',
        es: 'Escribe /reading test para iniciar',
        'pt-BR': 'Digite /reading test para iniciar uma avaliação de leitura'
      },
      keywords: ['reading', 'fluency', 'pronunciation', 'wcpm', 'assessment', 'ریڈنگ', 'پڑھنا', 'تلفظ', 'قراءة', 'lectura', 'leitura', 'fluência']
    }

    // ⚠️ ADD NEW CAPABILITIES HERE WHEN FEATURES ARE ADDED!
    // Follow the same structure:
    // {
    //   id: 'unique_id',
    //   name: { en, ur, ar, es, 'pt-BR' },
    //   description: { en, ur, ar, es, 'pt-BR' },
    //   howToUse: { en, ur, ar, es, 'pt-BR' },
    //   keywords: [...]
    // }
  ],

  // Detection keywords for capability questions
  detectionKeywords: {
    en: ['can you', 'do you', 'are you able', 'how do i', 'help me', 'what can', 'support'],
    ur: ['کیا آپ', 'کیسے', 'مدد', 'کیا کر سکتے', 'سپورٹ'],
    ar: ['هل يمكنك', 'كيف', 'مساعدة', 'هل تدعم', 'ماذا يمكنك'],
    es: ['puedes', 'cómo', 'ayuda', 'puedes hacer', 'apoyas']
    // No 'pt-BR' list on purpose: HelperAgentService.detectCapabilityInquiry
    // only skips real requests by English/Urdu/Arabic/Spanish verbs ('create',
    // 'crear', ...). Until Portuguese verbs ('criar', 'crie', 'fazer', 'faça',
    // 'gerar', ...) are added there, a pt-BR list here would turn "Você pode
    // fazer um plano de aula sobre frações?" into canned guidance instead of
    // a lesson plan.
  }
};
