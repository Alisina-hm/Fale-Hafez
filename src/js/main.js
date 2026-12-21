const form = document.getElementById("fortune-form");
const nameInput = document.getElementById("visitor-name");
const message = document.getElementById("message");
const playButton = document.getElementById("play-audio");

const equalizer = document.getElementById("equalizer");
const bars = equalizer.querySelectorAll("span");

// تنظیمات ElevenLabs
const API_KEY = "sk_0a09da485a38bf11ed4c7f0215d3730b22eaf93a17158915";
const VOICE_ID = "JBFqnCBsd6RMkjVDRZzb";

let currentAudio = null;
let currentAudioUrl = null;

// تنظیمات اکولایزر
let audioContext = null;
let analyser = null;
let animationId = null;
let audioSource = null;
let connectedAudio = null;

// ثبت فرم
form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = nameInput.value.trim();

  if (!name) {
    nameInput.focus();
    return;
  }

  // پاک کردن صدای قبلی هنگام شروع فال جدید
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }

  stopEqualizer();

  if (currentAudioUrl) {
    URL.revokeObjectURL(currentAudioUrl);
    currentAudioUrl = null;
  }

  playButton.hidden = true;
  playButton.disabled = true;
  playButton.textContent = "پخش فال";

  message.textContent = `دوست گرامی ${name}، فال شما در حال آماده‌سازی است...`;
  message.classList.add("visible");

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

    const title = result.data?.title ?? result.title;
    const taabir = result.data?.taabir;

    if (!title || !taabir) {
      throw new Error("اطلاعات فال ناقص است.");
    }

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

    message.textContent = `دوست گرامی ${name}، فال شما آماده شد. در حال تولید صدا...`;

    const audio = await generateHafezAudio(speechText);

    if (!audio) {
      message.textContent = "فال دریافت شد، اما تولید صدا با مشکل مواجه شد.";
      return result;
    }

    return result;
  } catch (error) {
    console.error("خطا در دریافت فال:", error);
    return null;
  }
}

// تولید صدای فال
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

    // توقف اکولایزر هنگام توقف صدا
    currentAudio.addEventListener("pause", stopEqualizer);

    // پایان پخش صدا
    currentAudio.addEventListener("ended", () => {
      stopEqualizer();
      message.textContent = "خواندن فال شما به پایان رسید.";
    });

    playButton.hidden = false;
    playButton.disabled = false;
    playButton.textContent = "پخش فال";

    message.textContent = "صدای فال آماده است. برای پخش کلیک کنید.";

    return currentAudio;
  } catch (error) {
    console.error("خطا در تولید صدا:", error);
    return null;
  }
}

// دکمه پخش فال و پخش مجدد
playButton.addEventListener("click", async () => {
  if (!currentAudio) return;

  // اگر صدا در حال پخش است، آن را متوقف و پاک کن
  if (!currentAudio.paused) {
    currentAudio.pause();
    currentAudio.currentTime = 0;

    stopEqualizer();

    currentAudio = null;

    if (currentAudioUrl) {
      URL.revokeObjectURL(currentAudioUrl);
      currentAudioUrl = null;
    }

    playButton.hidden = true;
    playButton.disabled = true;
    playButton.textContent = "پخش فال";

    message.textContent = "برای دریافت فال جدید، نام خود را وارد کنید.";

    nameInput.value = "";
    nameInput.focus();

    return;
  }

  // شروع پخش فال
  try {
    await currentAudio.play();

    playButton.textContent = "پخش مجدد";

    startEqualizer();

    message.textContent = "فال شما در حال پخش است.";
  } catch (error) {
    console.error("خطا در پخش صدا:", error);
    message.textContent = "پخش صدا با مشکل مواجه شد.";
  }
});

// راه‌اندازی اکولایزر
async function startEqualizer() {
  if (!currentAudio) return;

  try {
    if (!audioContext) {
      audioContext = new AudioContext();

      analyser = audioContext.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.8;
    }

    if (connectedAudio !== currentAudio) {
      if (audioSource) {
        audioSource.disconnect();
      }

      audioSource = audioContext.createMediaElementSource(currentAudio);
      audioSource.connect(analyser);
      analyser.connect(audioContext.destination);

      connectedAudio = currentAudio;
    }

    if (audioContext.state === "suspended") {
      await audioContext.resume();
    }

    cancelAnimationFrame(animationId);

    const data = new Uint8Array(analyser.frequencyBinCount);

    function animate() {
      analyser.getByteFrequencyData(data);

      const step = Math.max(1, Math.floor(data.length / bars.length));

      bars.forEach((bar, index) => {
        const value = data[index * step] || 0;
        const height = 5 + (value / 255) * 25;

        bar.style.height = `${height}px`;
      });

      animationId = requestAnimationFrame(animate);
    }

    animate();
  } catch (error) {
    console.error("خطا در اجرای اکولایزر:", error);
  }
}

// توقف اکولایزر
function stopEqualizer() {
  cancelAnimationFrame(animationId);

  bars.forEach((bar) => {
    bar.style.height = "5px";
  });
}
