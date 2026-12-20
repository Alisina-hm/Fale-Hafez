const form = document.getElementById("fortune-form");
const nameInput = document.getElementById("visitor-name");
const message = document.getElementById("message");
const playButton = document.getElementById("play-audio");

// تنظیمات ElevenLabs
const API_KEY = "sk_0a09da485a38bf11ed4c7f0215d3730b22eaf93a17158915";
const VOICE_ID = "JBFqnCBsd6RMkjVDRZzb";

let currentAudio = null;
let currentAudioUrl = null;

// ثبت فرم
form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = nameInput.value.trim();

  if (!name) {
    nameInput.focus();
    return;
  }

  message.textContent = `دوست گرامی ${name}، فال شما در حال آماده‌سازی است...`;

  message.classList.add("visible");

  // دریافت فال
  const fortune = await getHafezFortune(name);

  if (!fortune) {
    message.textContent =
      "در دریافت فال مشکلی پیش آمد. لطفاً دوباره تلاش کنید.";
  }
});

// دریافت فال حافظ
async function getHafezFortune(name) {
  try {
    const response = await fetch("https://open.nestapi.ir/apis-1/hafez-tabir");

    if (!response.ok) {
      throw new Error(`NestAPI Error: ${response.status}`);
    }

    const result = await response.json();

    // دریافت عنوان و تعبیر
    const title = result.data?.title ?? result.title;
    const taabir = result.data?.taabir;

    if (!title || !taabir) {
      throw new Error("اطلاعات فال ناقص است.");
    }

    // ساخت متن گویندگی
    const speechText = `
درود خدمت دوست گرامی ${name}.
امیدوارم روزگار بر کام شما باشد.

برای شما ${title} را می‌خوانم.

فال شما بدین شرح است:

${taabir}

خوشی را برای شما و خانوادتان آرزومندم.
`;

    console.log("عنوان فال:", title);
    console.log("تعبیر فال:", taabir);
    console.log("متن گویندگی:", speechText);

    // نمایش وضعیت تولید صدا
    message.textContent = `دوست گرامی ${name}، فال شما آماده شد. در حال تولید صدا...`;

    // ارسال متن به ElevenLabs
    const audio = await generateHafezAudio(speechText);

    if (!audio) {
      message.textContent = "فال دریافت شد، اما تولید صدا با مشکل مواجه شد.";
      return null;
    }

    message.textContent = `دوست گرامی ${name}، فال شما در حال پخش است.`;

    return result;
  } catch (error) {
    console.error("خطا در دریافت فال:", error);
    return null;
  }
}

// تولید و پخش صدای فال
async function generateHafezAudio(text) {
  try {
    playButton.hidden = true;
    playButton.disabled = true;

    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: {
          "xi-api-key": API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text: text,
          model_id: "eleven_v3",
          language_code: "fa",
          voice_settings: {
            stability: 0.45,
            similarity_boost: 0.75,
          },
        }),
      },
    );

    if (!response.ok) {
      throw new Error(await response.text());
    }

    const audioBlob = await response.blob();

    if (currentAudio) {
      currentAudio.pause();
      currentAudio = null;
    }

    if (currentAudioUrl) {
      URL.revokeObjectURL(currentAudioUrl);
    }

    currentAudioUrl = URL.createObjectURL(audioBlob);
    currentAudio = new Audio(currentAudioUrl);

    currentAudio.addEventListener("ended", () => {
      message.textContent = "خواندن فال شما به پایان رسید.";
    });

    playButton.hidden = false;
    playButton.disabled = false;

    message.textContent = "صدای فال آماده است. برای پخش کلیک کنید.";

    return currentAudio;
  } catch (error) {
    console.error("خطا در تولید صدا:", error);
    return null;
  }
}

playButton.addEventListener("click", async () => {
  if (!currentAudio) return;

  try {
    currentAudio.currentTime = 0;
    await currentAudio.play();

    message.textContent = "فال شما در حال پخش است.";
  } catch (error) {
    console.error("خطا در پخش صدا:", error);
    message.textContent = "پخش صدا با مشکل مواجه شد.";
  }
});
