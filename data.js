// 骨盆平衡日誌 - 課表資料與教學影片庫
// 每個動作的 videos 陣列皆支援多支影片（使用者自訂分類 IG Reels + 網路精選 YouTube 教學）

window.PELVIC_DATA = {
  routines: {
    daytime: {
      id: 'daytime',
      badge: '日間護腰 · 墊上強化',
      title: '日間護腰強化課表',
      subtitle: '專為久坐與下背痠痛族群設計，放鬆縮短的髖屈肌、提升髖關節活動度並喚醒深層核心與臀肌。',
      duration: '約 12–15 分鐘',
      surfaceTip: '建議在瑜珈墊或鋪有毛巾的硬質地面進行，保護膝蓋並獲得穩定支撐。',
      microReset: {
        title: '久坐 2 分鐘微重設（辦公室即可做）',
        subtitle: '每坐 45–50 分鐘起身一次，每日建議完成 3 次',
        timerSeconds: 30,
        image: './images/micro-reset.webp',
        steps: [
          '靠牆重心後移歸位：雙腳微彎背靠牆面、雙手向前平舉，將身體重心溫和往後放（不要硬捲骨盆），感受下背與核心自然貼近牆面停留 20–30 秒。',
          '椅邊站姿髖屈肌伸展：一手扶椅背，單腳往後跨一小步，夾緊後側臀部並微捲尾骨，每側 25–30 秒。',
          '站姿骨盆微捲動＋夾臀：雙腳與肩同寬、膝蓋微解鎖，吐氣輕收小腹並夾臀 3 秒，重複 5 次。'
        ],
        videos: [
          {
            instagramId: 'DeRZ_2YFF3q',
            url: 'https://www.instagram.com/reel/DeRZ_2YFF3q/',
            title: '骨盆前傾別亂糾正！靠牆站姿重心後移歸位示範',
            channel: '@re_chill_subang',
            summary: '提醒不要硬把骨盆往後拉，示範微屈膝靠牆、雙手前舉並將重心往後放的站姿歸位練習。',
            tag: '自訂影片'
          }
        ]
      },
      exercises: [
        {
          id: 'hip-flexor-stretch',
          order: 1,
          image: './images/hip-flexor-stretch.webp',
          category: '放鬆伸展',
          name: '高跪姿／低弓箭步髖屈肌伸展',
          enName: 'Half-Kneeling & Low Lunge Hip Flexor Stretch',
          target: '髂腰肌、股直肌（髖部前側與活動度）',
          dosage: '每側 30–45 秒 × 2 組',
          timerSeconds: 35,
          backCareNote: '先夾緊臀部、把尾骨微捲（骨盆後傾），再微微前移身體；切勿沒捲尾骨就硬往前壓，以免折到腰椎。',
          steps: [
            '採單膝跪地（或四足跪姿將一腳跨至同側手外側成低弓箭步），膝下可墊毛巾。',
            '吐氣時先夾緊後側臀部、骨盆做微後傾（捲尾骨），感受後腳鼠蹊部前側微緊。',
            '維持不塌腰，將重心水平往前推 2–5 公分加深拉伸，保持順暢呼吸。'
          ],
          videos: [
            {
              instagramId: 'Dfec5CvClUk',
              url: 'https://www.instagram.com/reel/Dfec5CvClUk/',
              title: '四足跪姿跨步低弓箭步：連續做一個月讓髖關節變輕鬆',
              channel: '@doublefitness510（倍速運動）',
              summary: '四足跪姿將單腳跨到手外側開髖，改善髖部緊繃、骨盆前傾與下背不適。',
              tag: '自訂影片'
            },
            {
              youtubeId: 'LvUUoiisZP8',
              title: '拯救骨盆前傾的重要拉筋：髖屈肌伸展運動',
              channel: '全人物理治療所',
              tag: '精選教學'
            },
            {
              youtubeId: 'IEbgmWjg2rw',
              title: 'Hip Flexor Stretch 半跪姿髖屈肌伸展',
              channel: 'MedicalEmpathy',
              tag: '精選教學'
            }
          ]
        },
        {
          id: 'seated-hip-mobility',
          order: 2,
          image: './images/seated-hip-mobility.webp',
          category: '髖關節活動度',
          name: '坐姿髖內旋與主動屈髖控制',
          enName: 'Seated Hip Internal Rotation & Active Hip Flexion',
          target: '髖內旋活動度、大腿前側伸展、脊椎與骨盆挺直控制',
          dosage: '每側 8–10 次或停留 30 秒 × 2 組',
          timerSeconds: 30,
          backCareNote: '單腳往外折時若膝蓋內側有拉扯痛感，請縮小彎曲角度或墊高臀部；挺背屈髖練習時避免圓背代償。',
          steps: [
            '【髖內旋伸髖】坐於墊上雙手後撐，右腳往外折放於臀旁、左腳踩地，雙腳輕微發力將髖部溫和往上延伸。',
            '【主動屈髖挺背】雙腳平放固定，雙手輕扶大腿後側或舉輕物輔助，練習不靠圓背、以髖關節為軸心維持脊椎挺直。',
            '左右換邊進行，感受髖關節打開與骨盆中立控制。'
          ],
          videos: [
            {
              instagramId: 'DfRz4TXS0nV',
              url: 'https://www.instagram.com/reel/DfRz4TXS0nV/',
              title: '骨盆前傾特別有感！坐姿後撐單腳外折抬髖伸展',
              channel: '@mobilitywithnoah（劉書豪 Noah）',
              summary: '示範右腳往外放、左腳立起踩地，雙腳同時用力向上延伸髖部的髖部活動度練習。',
              tag: '自訂影片'
            },
            {
              instagramId: 'DhJv6UkBeuO',
              url: 'https://www.instagram.com/reel/DhJv6UkBeuO/',
              title: '坐姿單腳外折髖內旋伸展與骨盆前傾解剖解析',
              channel: '@ranfit.tw（燃私教館）',
              summary: '搭配正常骨盆與骨盆前傾解剖對照，示範坐姿單腳外折改善久坐髖部活動度。',
              tag: '自訂影片'
            },
            {
              instagramId: 'DggqJuxxI3i',
              url: 'https://www.instagram.com/reel/DggqJuxxI3i/',
              title: '背打不直可能是髖關節問題！坐姿主動屈髖與骨盆控制',
              channel: '@john_trainer12.15（勁界健身）',
              summary: '雙腳固定輔助下練習挺直背部與主動屈髖，改善盤腿圓背與腰椎代償。',
              tag: '自訂影片'
            }
          ]
        },
        {
          id: 'dead-bug',
          order: 3,
          image: './images/dead-bug.webp',
          category: '核心抗伸展',
          name: '死蟲式',
          enName: 'Dead Bug',
          target: '腹橫肌、腹直肌（深層核心）',
          dosage: '左右交替 10–12 次 × 3 組',
          timerSeconds: 45,
          backCareNote: '下背痠痛降階版：先不舉手，改做「單腳腳跟輕點地」，全程確保下背像磁鐵一樣穩穩貼住地面不浮起。',
          steps: [
            '仰躺於墊上，雙手垂直舉向天花板，雙腳抬起使髖、膝呈 90 度。',
            '吐氣時收緊腹部，將下背平穩貼緊地面，肋骨微微下沉。',
            '緩慢將右手往頭頂延伸、左腳向前伸直（不碰地），吸氣收回後換對側。'
          ],
          videos: [
            {
              youtubeId: 'xZhwA0lgIs8',
              title: '核心訓練：「死蟲式 Dead Bug」正確示範',
              channel: '全人物理治療所',
              tag: '精選教學'
            },
            {
              youtubeId: 'Afa89jCoKuw',
              title: '死蟲式完整教學：降階版、標準版與常見錯誤',
              channel: '核心訓練教學',
              tag: '精選教學'
            }
          ]
        },
        {
          id: 'bird-dog',
          order: 4,
          image: './images/bird-dog.webp',
          category: '核心＋臀肌整合',
          name: '鳥狗式',
          enName: 'Bird-Dog',
          target: '核心穩定肌群、臀大肌、多裂肌',
          dosage: '左右交替 10–12 次 × 3 組',
          timerSeconds: 45,
          backCareNote: '後腳只需平推至與身體呈一直線，想像腳跟往後牆蹬，切忌將腿踢過高導致塌腰代償。',
          steps: [
            '採四足跪姿，手腕在肩膀正下方、膝蓋在髖部正下方，脊椎保持中立。',
            '微微收緊核心，吐氣時將右手往前伸、左腳往後平推延伸。',
            '在頂端停留 2 秒保持骨盆水平不翻轉，吸氣緩慢收回後換邊。'
          ],
          videos: [
            {
              youtubeId: 'kAkWUtcayOs',
              title: '鳥狗式（Bird-Dog）喚醒核心、延伸脊椎改善下背痛',
              channel: '全人物理治療所',
              tag: '精選教學'
            },
            {
              youtubeId: 'bE9E2BrPOq8',
              title: '【練健康動作資料庫】鳥狗式基礎訓練與肌動學教學',
              channel: '練健康',
              tag: '精選教學'
            }
          ]
        },
        {
          id: 'rkc-plank',
          order: 5,
          image: './images/rkc-plank.webp',
          category: '骨盆後傾強化',
          name: '捲尾骨平板支撐',
          enName: 'Posterior Tilt / RKC Plank',
          target: '前側核心、臀大肌協同收縮',
          dosage: '20–30 秒 × 3 組',
          timerSeconds: 25,
          backCareNote: '下背痠痛降階版：可改採「跪姿捲尾骨平板」或縮短為 15 秒 × 4 組；一旦感覺腰部下沉或痠緊就立刻休息。',
          steps: [
            '手肘撐地置於肩膀正下方，身體呈一直線。',
            '主動夾緊臀部、把尾骨往腳跟方向微捲（骨盆微後傾），下腹緊繃。',
            '保持均勻呼吸不憋氣，手肘想像輕微往腳尖方向拉近以強化核心張力。'
          ],
          videos: [
            {
              youtubeId: 'kg5soedc2vo',
              title: '棒式怎麼練？正確姿勢與常見錯誤示範',
              channel: 'AFAA 運動小教室',
              tag: '精選教學'
            },
            {
              youtubeId: 'w_nif3XIp4Q',
              title: '平板支撐：骨盆後傾是核心發力的關鍵',
              channel: '運動教學',
              tag: '精選教學'
            }
          ]
        },
        {
          id: 'childs-pose',
          order: 6,
          image: './images/childs-pose.webp',
          category: '收操／下背舒緩',
          name: '嬰兒式下背放鬆',
          enName: "Child's Pose",
          target: '下背豎脊肌、腰椎減壓',
          dosage: '停留 45–60 秒 × 2 組',
          timerSeconds: 45,
          backCareNote: '若當天久坐後腰特別痠，可直接作為舒緩恢復日的主力動作，配合慢速腹式呼吸讓腰部徹底卸力。',
          steps: [
            '跪姿雙膝微微打開，大腳趾輕碰，臀部緩慢往腳跟方向坐下。',
            '雙手向前延伸貼地，額頭輕靠墊面（或墊一顆枕頭），肩膀自然下沉。',
            '深吸氣感受下背部擴張，長吐氣讓骨盆與下背沉向地面。'
          ],
          videos: [
            {
              youtubeId: 'XHFeeRSib18',
              title: '「嬰兒姿 Child\'s Pose」輕柔伸展下背部與臀部',
              channel: '伸展教學',
              tag: '精選教學'
            },
            {
              youtubeId: 'xn9IWv3hZmM',
              title: '【下背伸展】一招嬰兒式伸展舒緩下背痛',
              channel: '下背伸展教學',
              tag: '精選教學'
            }
          ]
        }
      ]
    },

    bedtime: {
      id: 'bedtime',
      badge: '睡前床上 · 舒緩助眠',
      title: '睡前床上放鬆課表',
      subtitle: '釋放白天久坐累積在腰椎與髖部的張力，重新建立骨盆中立覺察並安定神經助眠。',
      duration: '約 5–10 分鐘',
      surfaceTip: '床墊偏軟時請專注於「溫和捲動、伸展與深層呼吸」，不需追求大幅度發力；睡覺時記得在膝下墊枕（仰睡）或雙膝夾枕（側睡）。',
      exercises: [
        {
          id: 'pelvic-tilt',
          order: 1,
          image: './images/pelvic-tilt.webp',
          category: '骨盆覺察',
          name: '仰臥骨盆時鐘／微後傾',
          enName: 'Supine Posterior Pelvic Tilt',
          target: '骨盆活動度、下腹深層啟動',
          dosage: '10–15 次 × 2 組',
          timerSeconds: 30,
          backCareNote: '動作幅度要小而溫和，靠下腹捲動讓下背貼平床面，不要用雙腳死命蹬床或聳肩。',
          steps: [
            '仰躺床上，雙膝彎曲、雙腳踩穩床面與骨盆同寬。',
            '吸氣時讓腰部自然微拱；吐氣時輕收下腹，想像恥骨往肚臍捲起。',
            '讓下背溫和地服貼床面（臀部不需離床），停留 3 秒後吸氣放鬆回位。'
          ],
          videos: [
            {
              instagramId: 'Df_Y4hSs_Lu',
              url: 'https://www.instagram.com/reel/Df_Y4hSs_Lu/',
              title: '改善骨盆前傾與小腹凸出：骨盆後傾＋抱膝＋蝴蝶式 4 動作',
              channel: '@fitmompayal（Dr. Payal Mevawala）',
              summary: '完整串聯抱膝式、延伸嬰兒式、仰臥骨盆後傾與仰躺蝴蝶式，喚醒深層核心並減少腰椎過度前凸。',
              tag: '自訂影片'
            },
            {
              youtubeId: '4j0vN1WEIyg',
              title: 'Posterior Pelvic Tilt Exercise 骨盆後傾練習示範',
              channel: 'Hip & Joint Recovery',
              tag: '精選教學'
            },
            {
              youtubeId: '_jyEmf7OOtc',
              title: 'Pelvic Tilt Exercise 仰臥骨盆捲動教學',
              channel: 'MedicalEmpathy',
              tag: '精選教學'
            }
          ]
        },
        {
          id: 'knee-to-chest',
          order: 2,
          image: './images/knee-to-chest.webp',
          category: '下背減壓',
          name: '雙膝抱胸伸展（可銜接仰躺蝴蝶式）',
          enName: 'Double Knee-to-Chest & Reclined Butterfly',
          target: '下背豎脊肌、腰椎後側減壓、鼠蹊放鬆',
          dosage: '停留 30–60 秒 × 2 組',
          timerSeconds: 45,
          backCareNote: '若膝蓋前側緊繃不適，改為雙手環抱「大腿後側」即可，避免過度壓迫膝關節。',
          steps: [
            '仰躺將雙膝緩慢拉向胸口，雙手輕抱小腿前側或大腿後側。',
            '保持薦骨與下背貼近床面，可輕輕左右小幅度搖晃按摩下背。',
            '完成後可順勢腳掌相對、雙膝自然外開進入「仰躺蝴蝶式」放鬆髖部 30–60 秒。'
          ],
          videos: [
            {
              instagramId: 'DejO99tzkBZ',
              url: 'https://www.instagram.com/reel/DejO99tzkBZ/',
              title: '在家 3 動作改善骨盆控制：抱膝捲腹＋仰躺蝴蝶式＋臀橋',
              channel: '@coach.arthur.tainan（小周教練）',
              summary: '示範仰躺抱膝 1 分鐘、仰躺蝴蝶式 1 分鐘與臀橋 1 分鐘的居家骨盆前傾放鬆與啟動組合。',
              tag: '自訂影片'
            },
            {
              youtubeId: '-2RIUaemz2o',
              title: '「抱膝運動」Knee to Chest Exercise 舒緩下背',
              channel: '丹尼爾醫師',
              tag: '精選教學'
            },
            {
              youtubeId: 'VtFMZ8rMpJA',
              title: '腰椎伸展運動－曲膝抱胸示範',
              channel: '復健衛教',
              tag: '精選教學'
            }
          ]
        },
        {
          id: 'single-knee-hip-release',
          order: 3,
          category: '床上髖屈肌放鬆',
          name: '床上單腳抱胸／床邊髖屈肌伸展',
          enName: 'Single Knee-to-Chest / Bed-Edge Thomas Stretch',
          target: '對側髂腰肌與大腿前側溫和拉長',
          dosage: '每側 30 秒 × 2 組',
          timerSeconds: 30,
          backCareNote: '可仰躺於床邊讓另一腳自然垂放（或在臀下墊捲起毛巾／滾筒），若下背跟著拱起，請把抱胸腳拉緊一點即可。',
          steps: [
            '仰躺床上（或移至床緣／臀下墊低枕），將右膝緊抱向胸口固定骨盆，使下背服貼床面。',
            '左腳緩慢往前伸直平放於床面（或垂出床緣），感受左側鼠蹊部前側溫和拉長。',
            '維持均勻呼吸 30 秒後，換邊重複相同動作。'
          ],
          videos: [
            {
              instagramId: 'DfCdA2OzMUg',
              url: 'https://www.instagram.com/reel/DfCdA2OzMUg/',
              title: '久坐髖屈肌緊繃救星：床邊／滾筒墊臀單腳抱胸伸展',
              channel: '@ranfit.tw（燃私教館）',
              summary: '示範躺在床邊緣或臀下墊滾筒，單腳拉向胸口、另一腿自然下放深度放鬆髂腰肌。',
              tag: '自訂影片'
            },
            {
              youtubeId: 'HQjgUYLSt9o',
              title: '【衛教】腰背與單腳抱膝伸展運動',
              channel: '健康生活衛教',
              tag: '精選教學'
            }
          ]
        },
        {
          id: 'bed-glute-bridge',
          order: 4,
          category: '溫和喚醒臀肌',
          name: '床上慢速捲動臀橋',
          enName: 'Bed Glute Bridge',
          target: '臀大肌、腿後側肌群',
          dosage: '10–12 次 × 2 組',
          timerSeconds: 40,
          backCareNote: '抬起高度到「肩－髖－膝呈直線」即可，小腿盡量保持垂直床面，千萬不要頂腰過高；若床墊過軟導致腰痠，可改在白天墊上執行。',
          steps: [
            '仰躺屈膝，雙腳踩穩床面與肩同寬，小腿約與床面垂直、腳跟微微下壓。',
            '吐氣時先做「骨盆微後傾」，再夾緊臀部將骨盆慢速抬起成一直線。',
            '頂端感受臀部出力停留 2 秒，吸氣時將背部由上往下緩慢放回床面。'
          ],
          videos: [
            {
              youtubeId: 'UvflKvABrFc',
              title: '臀橋式 Glute Bridge｜喚醒臀大肌，改善久坐腰痠背痛',
              channel: 'AFAA 運動小教室',
              tag: '精選教學'
            },
            {
              instagramId: 'DejO99tzkBZ',
              url: 'https://www.instagram.com/reel/DejO99tzkBZ/',
              title: '居家 3 動作示範（動作 3：臀橋 1 分鐘維持）',
              channel: '@coach.arthur.tainan（小周教練）',
              summary: '影片第 3 個動作示範小腿垂直地面、由臀部發力推起髖部的靜態／控制臀橋。',
              tag: '自訂影片'
            },
            {
              youtubeId: '2nyP1a_Vp9Q',
              title: '臀肌訓練－橋式（臀橋）細節教學',
              channel: 'Trainer KK',
              tag: '精選教學'
            }
          ]
        },
        {
          id: 'diaphragmatic-breathing',
          order: 5,
          category: '肋骨歸位助眠',
          name: '90/90 橫膈膜腹式呼吸',
          enName: '90/90 Diaphragmatic Breathing',
          target: '橫膈膜、腹橫肌、自律神經放鬆',
          dosage: '慢速深呼吸 8–10 次',
          timerSeconds: 60,
          backCareNote: '可在膝蓋下方墊一至兩顆枕頭，讓腰椎完全無壓；吐氣尾端感受下肋骨溫柔往內下方收合。',
          steps: [
            '仰躺屈膝（或膝下墊枕），一手輕放胸口、一手放於下肋骨與腹部。',
            '用鼻子緩慢吸氣 4 秒，感受腹部與側肋骨 360 度溫和擴張。',
            '用嘴巴像吹蠟燭般緩慢吐氣 6–8 秒，感受肋骨下沉、下背貼床後順勢入睡。'
          ],
          videos: [
            {
              youtubeId: '8LbGhBZPWxo',
              title: '3D 呼吸校正骨盆前傾與腹橫肌啟動練習',
              channel: '健康養成記 with Amber',
              tag: '精選教學'
            }
          ]
        }
      ]
    }
  },

  weeklySchedule: [
    { dayKey: 'mon', label: '週一', theme: '強化日 A', plan: '髖屈肌伸展 + 坐姿開髖 + 死蟲式 + 臀橋' },
    { dayKey: 'tue', label: '週二', theme: '舒緩恢復', plan: '髖屈肌伸展 + 坐姿開髖 + 嬰兒式 (純伸展)' },
    { dayKey: 'wed', label: '週三', theme: '強化日 B', plan: '髖屈肌伸展 + 鳥狗式 + 捲尾骨平板' },
    { dayKey: 'thu', label: '週四', theme: '舒緩恢復', plan: '髖屈肌伸展 + 坐姿開髖 + 嬰兒式 (純伸展)' },
    { dayKey: 'fri', label: '週五', theme: '強化日 A', plan: '髖屈肌伸展 + 坐姿開髖 + 死蟲式 + 臀橋' },
    { dayKey: 'sat', label: '週六', theme: '強化日 B', plan: '髖屈肌伸展 + 鳥狗式 + 捲尾骨平板' },
    { dayKey: 'sun', label: '週日', theme: '完全放鬆', plan: '散步 15 分鐘 + 輕度下背伸展' }
  ]
};
