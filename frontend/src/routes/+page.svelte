<script>
  import { onMount } from 'svelte';
  import { fade, fly } from 'svelte/transition';
  
  // --- 1. AYARLAR ---
  const API_URL = "http://localhost:1337"; 
  const EMAIL_DOMAIN = "yee.org.tr";

  const SOCIAL = {
    web: "www.yee.org.tr",
    facebook: "https://www.facebook.com/yeeorgtr",
    twitter: "https://twitter.com/yeeorgtr",
    instagram: "https://www.instagram.com/yeeorgtr",
    youtube: "https://www.youtube.com/user/yeeorgtr",
    flickr: "https://www.flickr.com/photos/yeeorgtr/albums/"
  };

  const UNIT_TRIGGER_KEYWORDS = [
    "Danışman", 
    "Büro Personeli", 
    "Uzman", 
    "Koordinatör", 
    "Okutman", 
    "YETKM", 
    "Asistan"
  ];

  const FALLBACK_UNITS = [
    "Destek Hizmetleri ve Bilişim Dairesi Başkanlığı",
    "Eğitim Dairesi Başkanlığı",
    "İnsan Kaynakları Dairesi Başkanlığı",
    "Kültürel Tanıtım ve Projeler Dairesi Başkanlığı",
    "Strateji Geliştirme Dairesi Başkanlığı",
    "Özel Kalem Müdürlüğü"
  ];

  // --- 2. STATE ---
  let name = "";
  let surname = "";
  let email = "";
  let extension = "1234";
  
  // Listeler
  let jobTitlesList = []; 
  let unitsList = FALLBACK_UNITS; 
  let locationsList = [];

  // Seçimler
  let selectedTitleId = "";
  let customTitleInput = "";
  let selectedUnitName = "";
  let locationId = ""; 
  let addressText = "";
  let phoneText = "";
  let faxText = "";

  // Kontroller
  let isEmailEdited = false;
  let showLogin = false;
  let isLoggedIn = false;
  let isLoading = false;
  let isLoadingData = false; // Yeni: Bilgiler getirilirken loading state
  let copied = false;
  let auth = { email: "", password: "", token: "" };
  
  // Yeni: Bilgi getirme feedback state'i
  let fetchFeedback = { show: false, message: "", type: "success" };

  // --- 3. MANTIK VE HESAPLAMALAR ---

  // A. Unvan Metnini Bul
  $: selectedTitleObj = jobTitlesList.find(j => j.id == selectedTitleId);
  
  $: displayTitle = (selectedTitleId === 'other') 
      ? customTitleInput 
      : (selectedTitleObj ? `${selectedTitleObj.titleTR}${selectedTitleObj.titleEN ? ' / ' + selectedTitleObj.titleEN : ''}` : "");

  // B. Birim Seçimi Gösterilsin mi?
  $: showUnitSelect = (selectedTitleId === 'other') || (selectedTitleObj && UNIT_TRIGGER_KEYWORDS.some(k => selectedTitleObj.titleTR.includes(k)));

  $: if (!showUnitSelect && selectedTitleId !== 'other') {
      selectedUnitName = "";
  }

  // C. STANDART İSİM FORMATLAMA
  const formatNameStandard = (str) => {
    if (!str) return '';
    return str
      .toLowerCase()
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
      .trim();
  };

  $: formattedName = formatNameStandard(name);
  $: formattedSurname = formatNameStandard(surname);

  // D. Otomatik E-Posta
  const trToEn = (t) => t?.replace(/ğ/g,"g").replace(/Ğ/g,"G").replace(/ü/g,"u").replace(/Ü/g,"U").replace(/ş/g,"s").replace(/Ş/g,"S").replace(/ı/g,"i").replace(/İ/g,"i").replace(/ö/g,"o").replace(/Ö/g,"O").replace(/ç/g,"c").replace(/Ç/g,"C").replace(/\s+/g,"").toLowerCase() || "";

  $: if (name && surname && !isEmailEdited) {
    const cleanName = trToEn(formattedName).toLowerCase().replace(/\s+/g, '');
    const cleanSurname = trToEn(formattedSurname).toLowerCase().replace(/\s+/g, '');
    email = `${cleanName}.${cleanSurname}@${EMAIL_DOMAIN}`.replace(/\.{2,}/g, '.');
  }

  // E. Lokasyon Değişimi
  function handleLocationChange() {
    const loc = locationsList.find(l => l.id == locationId);
    if (loc) {
      addressText = loc.adress || "";
      phoneText = loc.fixedPhone || "";
      faxText = loc.fax || "";
    }
  }

  // --- 4. API ---

  const normalize = (data) => {
    if (!data) return null;
    if (Array.isArray(data)) return data.map(normalize);
    if (data.attributes) return { id: data.id, ...data.attributes, ...normalize(data.attributes) };
    return data;
  };

  function findMatchingUnit(apiUnit, unitsList) {
    if (!apiUnit) return null;
    
    let unitNameFromApi = '';
    if (typeof apiUnit === 'object') {
        unitNameFromApi = apiUnit.name || apiUnit.title || apiUnit.unitName || apiUnit.birimAdi || '';
        if (!unitNameFromApi && apiUnit.attributes) {
            unitNameFromApi = apiUnit.attributes.name || apiUnit.attributes.title || '';
        }
        if (!unitNameFromApi && apiUnit.data && apiUnit.data.attributes) {
            unitNameFromApi = apiUnit.data.attributes.name || apiUnit.data.attributes.title || '';
        }
    } else {
        unitNameFromApi = apiUnit;
    }
    
    if (!unitNameFromApi) return null;
    
    const foundUnit = unitsList.find(unit => {
        return unit.toLowerCase().trim() === unitNameFromApi.toLowerCase().trim();
    });
    
    return foundUnit || null;
  }

  async function handleLogin() {
    if(!auth.email || !auth.password) return alert("Bilgileri giriniz.");
    isLoading = true;
    try {
      const res = await fetch(`${API_URL}/api/auth/local`, {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ identifier: auth.email, password: auth.password })
      });
      const data = await res.json();
      if(data.jwt) {
        auth.token = data.jwt; isLoggedIn = true; showLogin = false;
        localStorage.setItem('strapi_jwt', data.jwt);
        showFeedback("Giriş başarılı! Bilgileriniz yükleniyor...", "success");
        await fetchUserInfo();
      } else { 
        showFeedback("Giriş başarısız. Lütfen bilgilerinizi kontrol edin.", "error");
      }
    } catch(e) { 
      showFeedback("Sunucu hatası. Lütfen daha sonra tekrar deneyin.", "error");
    } finally { isLoading = false; }
  }

  // Yeni: Feedback gösterimi
  function showFeedback(message, type = "success") {
    fetchFeedback = { show: true, message, type };
    setTimeout(() => {
      fetchFeedback.show = false;
    }, 3000);
  }

  async function fetchUserInfo() {
    if (!auth.token) {
      showLogin = true;
      return;
    }
    isLoadingData = true; // Yükleme başladı
    
    try {
      const meRes = await fetch(`${API_URL}/api/users/me`, { 
        headers: { Authorization: `Bearer ${auth.token}` } 
      });
      const meData = await meRes.json();
      
      const fullRes = await fetch(`${API_URL}/api/users/${meData.id}?populate=*`, { 
        headers: { Authorization: `Bearer ${auth.token}` } 
      });
      let user = await fullRes.json();
      
      name = formatNameStandard(user.name || "");
      surname = formatNameStandard(user.surname || "");
      extension = user.extension || "";
      if(user.email) { email = user.email; isEmailEdited = true; }

      if(user.job_title || user.jobTitle) {
         const uJob = user.job_title || user.jobTitle;
         const found = jobTitlesList.find(j => j.id === uJob.id || j.titleTR === uJob.titleTR);
         if(found) selectedTitleId = found.id;
         else {
            selectedTitleId = "other";
            customTitleInput = uJob.titleTR || uJob.title || "";
         }
      }

      if(user.unit) {
        const matchedUnit = findMatchingUnit(user.unit, unitsList);
        if (matchedUnit) {
            selectedUnitName = matchedUnit;
        } else {
            let unitNameFromApi = '';
            if (typeof user.unit === 'object') {
                unitNameFromApi = user.unit.name || user.unit.title || user.unit.birimAdi || JSON.stringify(user.unit);
            } else {
                unitNameFromApi = user.unit;
            }
            
            if (!unitsList.includes(unitNameFromApi)) {
                unitsList.push(unitNameFromApi);
            }
            selectedUnitName = unitNameFromApi;
        }
      } else {
        selectedUnitName = "";
      }
      
      if(user.location) {
         const uLocTitle = user.location.title;
         const foundLoc = locationsList.find(l => l.title === uLocTitle);
         if(foundLoc) {
            locationId = foundLoc.id;
            handleLocationChange();
         }
      }

      showFeedback("Bilgileriniz başarıyla yüklendi!", "success");
      
    } catch(e) { 
      console.error("❌ Kullanıcı bilgileri getirilirken hata:", e); 
      showFeedback("Bilgiler getirilirken hata oluştu. Lütfen tekrar deneyin.", "error");
      if(e.message.includes("Forbidden")) handleLogout(); 
    } 
    finally { 
      isLoadingData = false; // Yükleme bitti
    }
  }

  function handleGetUserInfo() {
    if (!isLoggedIn) {
      showLogin = true;
    } else {
      showFeedback("Bilgileriniz getiriliyor...", "info");
      fetchUserInfo();
    }
  }

  function handleLogout() {
    auth.token = ""; isLoggedIn = false; localStorage.removeItem('strapi_jwt');
    name = ""; surname = ""; email = ""; selectedTitleId = ""; selectedUnitName = ""; addressText="";
    isEmailEdited = false;
    showFeedback("Çıkış yapıldı.", "info");
  }

  // RESPONSIVE İMZA KOPYALAMA
  function copySignature() {
    const signatureHTML = `
<!-- YEE İMZA ŞABLONU -->
<table cellpadding="0" cellspacing="0" border="0" width="100%" style="font-family: Arial, Helvetica, sans-serif; font-size: 14px; color: #333333; line-height: 1.4; max-width: 600px; border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt;">
  <tbody>
    <tr>
      <td valign="top" style="padding-right: 20px; width: 140px; border-right: 2px solid #0891b2; vertical-align: middle;">
        <a href="https://yee.org.tr" target="_blank" style="text-decoration: none; display: block;">
          <img src="https://www.yee.org.tr/Signature/img/imza_01_yeni.png" style="display: block; border: 0; max-width: 120px; height: auto;" alt="YEE Logo" />
        </a>
      </td>

      <td valign="top" style="padding-left: 20px;">
        <div style="font-family: Arial, sans-serif; font-size: 18px; font-weight: bold; color: #164e63; margin: 0; padding-bottom: 4px;">
          ${formattedName || 'Ad'} <span style="text-transform: uppercase;">${formattedSurname || 'SOYAD'}</span>
        </div>

        <div style="font-family: Arial, sans-serif; font-size: 16px; color: #0891b2; font-weight: bold; margin: 0; padding-bottom: 6px;">
          ${displayTitle || 'Unvan'}
        </div>

        ${selectedUnitName ? `
        <div style="font-family: Arial, sans-serif; font-size: 14px; color: #64748b; font-weight: bold; margin: 0; padding-bottom: 12px;">
          ${selectedUnitName}
        </div>
        ` : '<div style="height: 12px; font-size: 1px; line-height: 1px;">&nbsp;</div>'}

        <div style="border-top: 1px solid #e2e8f0; height: 8px; font-size: 1px; line-height: 1px;">&nbsp;</div>

        <div style="font-family: Arial, sans-serif; font-size: 12px; color: #334155; margin-bottom: 8px;">
          <span style="color: #0891b2; font-weight: bold;">Adres:</span>
          ${addressText ? addressText.replace(/\n/g, '<br/>') : 'Lokasyon seçiniz'}
          ${addressText ? `&nbsp;<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressText)}" target="_blank" style="text-decoration: none; border: none; display: inline-block;"><img src="https://cdn-icons-png.flaticon.com/512/684/684908.png" width="12" height="12" alt="Harita" style="vertical-align: middle; border: 0;" /></a>` : ''}
        </div>

        <div style="font-family: Arial, sans-serif; font-size: 12px; color: #334155; line-height: 1.6; margin-bottom: 12px;">
          <span style="color: #0891b2; font-weight: bold;">Tel:</span>
          ${phoneText || 'Telefon'}
          ${extension ? `/ ${extension}` : ''}
          ${faxText ? `&nbsp;<span style="color: #cbd5e1;">|</span>&nbsp;<span style="color: #0891b2; font-weight: bold;">Faks:</span> ${faxText}` : ''}
          <br />
          <span style="color: #0891b2; font-weight: bold;">Web:</span>
          <a href="https://${SOCIAL.web}" style="color:#06b6d4; text-decoration:none;">${SOCIAL.web}</a>
          &nbsp;<span style="color: #cbd5e1;">|</span>&nbsp;
          <span style="color: #0891b2; font-weight: bold;">E-Posta:</span>
          <a href="mailto:${email || 'email@yee.org.tr'}" style="color:#06b6d4; text-decoration:none;">${email || 'email@yee.org.tr'}</a>
        </div>

        <table cellpadding="0" cellspacing="0" border="0" style="border-spacing: 0;">
          <tbody>
            <tr>
              <td style="padding-right: 6px; padding-bottom: 0;">
                <a href="${SOCIAL.facebook}" target="_blank" style="text-decoration: none;">
                  <img src="https://i.ibb.co/GvKg09zZ/facebook-1.png" width="20" height="20" alt="Facebook" style="display: block; border: 0;" />
                </a>
              </td>
              <td style="padding-right: 6px; padding-bottom: 0;">
                <a href="${SOCIAL.twitter}" target="_blank" style="text-decoration: none;">
                  <img src="https://i.ibb.co/hFWYpgNK/twitter-1.png" width="20" height="20" alt="Twitter" style="display: block; border: 0;" />
                </a>
              </td>
              <td style="padding-right: 6px; padding-bottom: 0;">
                <a href="${SOCIAL.instagram}" target="_blank" style="text-decoration: none;">
                  <img src="https://i.ibb.co/0R9FRHjc/instagram-1.png" width="20" height="20" alt="Instagram" style="display: block; border: 0;" />
                </a>
              </td>
              <td style="padding-right: 6px; padding-bottom: 0;">
                <a href="${SOCIAL.youtube}" target="_blank" style="text-decoration: none;">
                  <img src="https://i.ibb.co/0yB3DpBg/youtube-1.png" width="20" height="20" alt="Youtube" style="display: block; border: 0;" />
                </a>
              </td>
              <td style="padding-bottom: 0;">
                <a href="${SOCIAL.flickr}" target="_blank" style="text-decoration: none;">
                  <img src="https://i.ibb.co/8gHYJ0V4/flickr-1.png" width="20" height="20" alt="Flickr" style="display: block; border: 0;" />
                </a>
              </td>
            </tr>
          </tbody>
        </table>
      </td>
    </tr>
  </tbody>
</table>
<!-- YEE İMZA SONU -->`;

    const tempElement = document.createElement('div');
    tempElement.innerHTML = signatureHTML;
    document.body.appendChild(tempElement);

    const range = document.createRange();
    range.selectNode(tempElement);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);

    try {
      const successful = document.execCommand('copy');
      if (successful) {
        copied = true;
        showFeedback("İmza başarıyla kopyalandı!", "success");
        setTimeout(() => copied = false, 2500);
      }
    } catch (err) {
      console.error('Kopyalama hatası:', err);
      showFeedback("Kopyalama hatası!", "error");
    } finally {
      selection.removeAllRanges();
      document.body.removeChild(tempElement);
    }
  }

  onMount(async () => {
    try {
       const [locRes, jobRes] = await Promise.all([
          fetch(`${API_URL}/api/locations`).then(r => r.json()),
          fetch(`${API_URL}/api/job-titles`).then(r => r.json())
       ]);
       locationsList = normalize(locRes.data) || [];
       jobTitlesList = normalize(jobRes.data) || [];

       if(locationsList.length > 0) {
           locationId = locationsList[0].id;
           handleLocationChange();
       }
       
    } catch(e) {
      console.error("Başlangıç verileri yüklenirken hata:", e);
    }
    const token = localStorage.getItem('strapi_jwt');
    if(token) { auth.token = token; isLoggedIn = true; fetchUserInfo(); }
  });

  // 2025 Tasarım Değişkenleri
  const glassCard = "bg-gradient-to-br from-white/5 to-white/2 backdrop-blur-[40px] border border-white/10 rounded-2xl lg:rounded-3xl shadow-2xl shadow-black/20 overflow-hidden";
  const inputStyle = "w-full bg-black/10 border border-white/5 rounded-xl px-4 py-3.5 text-white placeholder-white/20 focus:outline-none focus:bg-white/5 focus:border-cyan-400/50 transition-all duration-300 text-sm lg:text-base font-light";
  const labelStyle = "text-[10px] lg:text-[11px] font-semibold text-cyan-300/70 uppercase tracking-widest mb-1.5 block ml-1";
</script>

<div
  class="h-screen w-full bg-gradient-to-br from-gray-950 via-black to-gray-900 font-sans text-white flex items-center justify-center p-2 lg:p-4 relative overflow-hidden"
>
  <!-- BACKGROUND 2025 -->
  <div class="fixed inset-0 pointer-events-none">
    <div class="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-gray-900 via-black to-gray-950"></div>
    <div class="absolute top-1/4 left-1/4 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl animate-pulse-slow"></div>
    <div class="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-500/5 rounded-full blur-3xl animate-pulse-slow" style="animation-delay: 1s"></div>
    <div class="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-transparent via-black/20 to-black"></div>
  </div>

  <!-- FEEDBACK NOTIFICATION -->
  {#if fetchFeedback.show}
    <div
      transition:fly={{ y: -20, duration: 300 }}
      class="fixed top-4 left-1/2 transform -translate-x-1/2 z-[1000] min-w-[280px]"
    >
      <div class={`px-4 py-3 rounded-xl shadow-2xl backdrop-blur-xl border ${
        fetchFeedback.type === 'success' 
          ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-200' 
          : fetchFeedback.type === 'error'
          ? 'bg-rose-500/10 border-rose-500/20 text-rose-200'
          : 'bg-cyan-500/10 border-cyan-500/20 text-cyan-200'
      }`}>
        <div class="flex items-center gap-2">
          {#if fetchFeedback.type === 'success'}
            <svg class="w-5 h-5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
            </svg>
          {:else if fetchFeedback.type === 'error'}
            <svg class="w-5 h-5 text-rose-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
            </svg>
          {:else}
            <svg class="w-5 h-5 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
            </svg>
          {/if}
          <span class="text-sm font-medium">{fetchFeedback.message}</span>
        </div>
      </div>
    </div>
  {/if}

  <!-- MODERN HEADER -->
  <div class="absolute top-4 left-0 right-0 px-4 lg:px-8 z-50">
    <div class="max-w-7xl mx-auto flex justify-between items-center">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 lg:w-12 lg:h-12 rounded-xl flex items-center justify-center bg-gradient-to-br from-white/5 to-white/10 backdrop-blur-sm border border-white/10 shadow-xl">
          <img
            src="https://www.yee.org.tr/Signature/img/imza_01_yeni.png"
            alt="Yunus Emre Enstitüsü Logo"
            class="h-6 lg:h-8 w-auto object-contain"
          />
        </div>
        <div>
          <h1 class="text-sm lg:text-base font-bold bg-gradient-to-r from-white via-cyan-100 to-white bg-clip-text text-transparent">
            YEE İmza Oluşturucu
          </h1>
          <p class="text-[9px] lg:text-[10px] text-white/30 font-light">Profesyonel Kurumsal Kimlik</p>
        </div>
      </div>

      <!-- USER AREA -->
      <div class="flex items-center gap-2">
        {#if isLoggedIn}
          <div class="hidden sm:flex items-center gap-2 bg-white/5 backdrop-blur-sm border border-white/10 rounded-full px-3 py-1.5">
            <div class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></div>
            <div class="text-xs text-white/70">
              {#if name || surname}
                {formattedName} {formattedSurname}
              {:else if auth.email}
                {auth.email.split('@')[0]}
              {/if}
            </div>
          </div>
          <button
            on:click={handleLogout}
            class="group relative px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-300 overflow-hidden"
          >
            <div class="absolute inset-0 bg-gradient-to-r from-rose-500/10 to-rose-600/10 group-hover:from-rose-500/20 group-hover:to-rose-600/20"></div>
            <div class="flex items-center gap-1.5 relative">
              <svg class="w-4 h-4 text-rose-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path>
              </svg>
              <span class="text-white/70 group-hover:text-white">Çıkış</span>
            </div>
          </button>
        {:else}
          <button
            on:click={() => (showLogin = true)}
            class="group relative px-4 py-2 rounded-full text-xs font-medium transition-all duration-300 overflow-hidden"
          >
            <div class="absolute inset-0 bg-gradient-to-r from-cyan-500/10 to-blue-600/10 group-hover:from-cyan-500/20 group-hover:to-blue-600/20"></div>
            <div class="flex items-center gap-1.5 relative">
              <svg class="w-4 h-4 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1"></path>
              </svg>
              <span class="text-white/70 group-hover:text-white">Giriş Yap</span>
            </div>
          </button>
        {/if}
      </div>
    </div>
  </div>

  <!-- MAIN CONTENT -->
  <div class="w-full max-w-6xl px-4 mt-20">
    <div class="{glassCard} w-full grid grid-cols-1 lg:grid-cols-12 min-h-[600px]">
      
      <!-- LEFT: MODERN FORM -->
      <div class="lg:col-span-5 p-4 lg:p-6 border-r border-white/5">
        <div class="mb-6">
          <div class="flex justify-between items-center mb-1">
            <h2 class="text-base lg:text-lg font-semibold text-white flex items-center gap-2">
              <span class="w-6 h-0.5 bg-gradient-to-r from-cyan-400 to-blue-400 rounded-full"></span>
              Kişisel Bilgiler
            </h2>
            
            <!-- BİLGİLERİ GETİR BUTTONU -->
            <button
              on:click={handleGetUserInfo}
              disabled={isLoadingData}
              class="group relative px-4 py-2 rounded-xl text-xs font-medium transition-all duration-300 overflow-hidden disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <div class="absolute inset-0 bg-gradient-to-r from-cyan-500/10 to-blue-600/10 group-hover:from-cyan-500/20 group-hover:to-blue-600/20"></div>
              <div class="flex items-center gap-2 relative">
                {#if isLoadingData}
                  <svg class="animate-spin w-4 h-4 text-cyan-400" fill="none" viewBox="0 0 24 24">
                    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                    <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span class="text-cyan-300">Yükleniyor...</span>
                {:else}
                  <svg class="w-4 h-4 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path>
                  </svg>
                  <span class="text-white/70 group-hover:text-white">Bilgileri Getir</span>
                {/if}
              </div>
            </button>
          </div>
          <p class="text-xs text-white/30 font-light ml-8">Güncel bilgilerinizi sisteme aktarın</p>
        </div>

        <div class="space-y-4">
          <!-- NAME & SURNAME -->
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class={labelStyle}>Ad</label>
              <input
                bind:value={name}
                class="{inputStyle}"
                placeholder="Adınız"
              />
            </div>
            <div>
              <label class={labelStyle}>Soyad</label>
              <input
                bind:value={surname}
                class="{inputStyle}"
                placeholder="Soyadınız"
              />
            </div>
          </div>

          <!-- EMAIL -->
          <div>
            <label class={labelStyle}>E-Posta</label>
            <input
              bind:value={email}
              on:input={() => (isEmailEdited = true)}
              class="{inputStyle}"
              placeholder="ad.soyad@yee.org.tr"
            />
          </div>

          <!-- TITLE -->
          <div>
            <label class={labelStyle}>Unvan</label>
            <div class="relative group">
              <select
                bind:value={selectedTitleId}
                class="{inputStyle} appearance-none cursor-pointer group-hover:border-cyan-400/30"
              >
                <option value="" disabled selected>Unvan Seçiniz...</option>
                {#each jobTitlesList as job}
                  <option value={job.id} class="bg-gray-900">
                    {job.titleTR}
                    {job.titleEN ? `/ ${job.titleEN}` : ''}
                  </option>
                {/each}
                <option value="other" class="bg-gray-900 text-cyan-400 font-semibold">-- Diğer --</option>
              </select>
              <div class="absolute right-3 top-1/2 -translate-y-1/2 text-white/20 group-hover:text-cyan-400 transition-colors">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
                </svg>
              </div>
            </div>
          </div>

          <!-- CUSTOM TITLE -->
          {#if selectedTitleId === 'other'}
            <div transition:fade>
              <label class={labelStyle}>Özel Unvan</label>
              <input
                bind:value={customTitleInput}
                placeholder="Özel unvanınızı yazın"
                class="{inputStyle} border-cyan-400/30 focus:border-cyan-400/60"
              />
            </div>
          {/if}

          <!-- UNIT SELECTION -->
          {#if showUnitSelect}
            <div transition:fade class="rounded-xl bg-gradient-to-br from-cyan-900/5 to-blue-900/5 border border-cyan-400/10 p-3">
              <label class={labelStyle}>Bağlı Birim</label>
              <div class="relative group">
                <select
                  bind:value={selectedUnitName}
                  class="w-full bg-black/20 border border-cyan-400/20 rounded-xl px-4 py-3.5 text-white placeholder-white/30 focus:outline-none focus:bg-black/30 focus:border-cyan-400/50 transition-all duration-300 text-sm appearance-none cursor-pointer"
                >
                  <option value="">Birim Seçiniz...</option>
                  {#each unitsList as unit}
                    <option value={unit} class="bg-gray-900">{unit}</option>
                  {/each}
                </select>
                <div class="absolute right-3 top-1/2 -translate-y-1/2 text-white/20 group-hover:text-cyan-400 transition-colors">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
                  </svg>
                </div>
              </div>
            </div>
          {/if}

          <!-- LOCATION -->
          <div>
            <label class={labelStyle}>Lokasyon</label>
            <div class="relative group">
              <select
                bind:value={locationId}
                on:change={handleLocationChange}
                class="{inputStyle} appearance-none cursor-pointer"
              >
                {#each locationsList as l}
                  <option value={l.id} class="bg-gray-900">{l.title}</option>
                {/each}
              </select>
              <div class="absolute right-3 top-1/2 -translate-y-1/2 text-white/20 group-hover:text-cyan-400 transition-colors">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
                </svg>
              </div>
            </div>
          </div>

          <!-- PHONE & EXTENSION -->
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class={labelStyle}>Telefon</label>
              <input
                bind:value={phoneText}
                class="{inputStyle}"
              />
            </div>
            <div>
              <label class={labelStyle}>Dahili No</label>
              <input
                bind:value={extension}
                class="{inputStyle}"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- RIGHT: MODERN PREVIEW -->
      <div class="lg:col-span-7 bg-gradient-to-br from-gray-50 to-white p-4 lg:p-8 flex flex-col">
        <div class="flex-1 flex flex-col">
          <!-- PREVIEW HEADER -->
          <div class="mb-4">
            <div class="flex items-center justify-between">
              <h2 class="text-base lg:text-lg font-semibold text-gray-900 flex items-center gap-2">
                <span class="w-6 h-0.5 bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full"></span>
                İmza Önizleme
              </h2>
              <div class="text-xs text-gray-500 font-light">Gerçek zamanlı önizleme</div>
            </div>
            <p class="text-xs text-gray-400 ml-8">İmzanız mail istemcilerinde bu şekilde görünecek</p>
          </div>

          <!-- SIGNATURE PREVIEW -->
          <div class="flex-1 bg-white rounded-2xl shadow-xl border border-gray-100 p-4 lg:p-6 flex items-center justify-center">
            <div class="w-full max-w-lg">
              <div id="signature-html" class="signature-preview transform scale-95 lg:scale-100">
                <table
                  cellpadding="0"
                  cellspacing="0"
                  border="0"
                  style="font-family: Arial, Helvetica, sans-serif; font-size: 14px; color: #333333; line-height: 1.4; width: 100%; border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt;"
                >
                  <tbody>
                    <tr>
                      <td valign="top" style="padding-right: 20px; width: 130px; border-right: 2px solid #0891b2; vertical-align: middle;">
                        <a href="https://yee.org.tr" target="_blank" style="text-decoration: none; display: block;">
                          <img
                            src="https://www.yee.org.tr/Signature/img/imza_01_yeni.png"
                            style="display: block; border: 0; width: 110px; height: auto;"
                            alt="YEE Logo"
                          />
                        </a>
                      </td>

                      <td valign="top" style="padding-left: 20px;">
                        <div style="font-family: Arial, sans-serif; font-size: 18px; line-height: 1.2; font-weight: bold; color: #164e63; margin: 0; padding-bottom: 4px;">
                          {#if formattedName || formattedSurname}
                            {formattedName} <span style="text-transform: uppercase;">{formattedSurname}</span>
                          {:else}
                            <span style="color: #cbd5e1;">Ad</span> <span style="color: #cbd5e1; text-transform: uppercase;">SOYAD</span>
                          {/if}
                        </div>

                        <div style="font-family: Arial, sans-serif; font-size: 16px; color: #0891b2; font-weight: bold; margin: 0; padding-bottom: 4px;">
                          {displayTitle || '<span style="color: #cbd5e1;">Unvan</span>'}
                        </div>

                        {#if selectedUnitName}
                          <div style="font-family: Arial, sans-serif; font-size: 13px; color: #64748b; font-weight: bold; margin: 0; padding-bottom: 8px;">
                            {selectedUnitName}
                          </div>
                        {:else}
                          <div style="height: 8px; font-size: 1px; line-height: 1px;">&nbsp;</div>
                        {/if}
                        
                        <div style="border-top: 1px solid #e2e8f0; height: 8px; font-size: 1px; line-height: 1px;">&nbsp;</div>

                        <div style="font-family: Arial, sans-serif; font-size: 12px; color: #334155; margin-bottom: 6px;">
                          <span style="color: #0891b2; font-weight: bold;">Adres:</span>
                          {@html addressText ? addressText.replace(/\n/g, '<br/>') : '<span style="color: #cbd5e1;">Lokasyon seçiniz</span>'}
                        </div>

                        <div style="font-family: Arial, sans-serif; font-size: 12px; color: #334155; line-height: 1.4; margin-bottom: 10px;">
                          <span style="color: #0891b2; font-weight: bold;">Tel:</span>
                          {phoneText || '<span style="color: #cbd5e1;">Telefon</span>'}
                          {#if extension}
                            / {extension}
                          {/if}
                          <br />
                          <span style="color: #0891b2; font-weight: bold;">Web:</span>
                          <a href={`https://${SOCIAL.web}`} style="color:#06b6d4; text-decoration:none;">{SOCIAL.web}</a>
                          &nbsp;<span style="color: #cbd5e1;">|</span>&nbsp;
                          <span style="color: #0891b2; font-weight: bold;">E-Posta:</span>
                          <a href="mailto:{email}" style="color:#06b6d4; text-decoration:none;">{email || '<span style="color: #cbd5e1;">email@yee.org.tr</span>'}</a>
                        </div>

                        <table cellpadding="0" cellspacing="0" border="0" style="border-spacing: 0;">
                          <tbody>
                            <tr>
                              <td style="padding-right: 6px;">
                                <a href={SOCIAL.facebook} target="_blank" style="text-decoration: none;">
                                  <img
                                    src="https://i.ibb.co/GvKg09zZ/facebook-1.png"
                                    width="18"
                                    height="18"
                                    alt="Facebook"
                                    style="display: block; border: 0; opacity: 0.8;"
                                  />
                                </a>
                              </td>
                              <td style="padding-right: 6px;">
                                <a href={SOCIAL.twitter} target="_blank" style="text-decoration: none;">
                                  <img
                                    src="https://i.ibb.co/hFWYpgNK/twitter-1.png"
                                    width="18"
                                    height="18"
                                    alt="Twitter"
                                    style="display: block; border: 0; opacity: 0.8;"
                                  />
                                </a>
                              </td>
                              <td style="padding-right: 6px;">
                                <a href={SOCIAL.instagram} target="_blank" style="text-decoration: none;">
                                  <img
                                    src="https://i.ibb.co/0R9FRHjc/instagram-1.png"
                                    width="18"
                                    height="18"
                                    alt="Instagram"
                                    style="display: block; border: 0; opacity: 0.8;"
                                  />
                                </a>
                              </td>
                              <td style="padding-right: 6px;">
                                <a href={SOCIAL.youtube} target="_blank" style="text-decoration: none;">
                                  <img
                                    src="https://i.ibb.co/0yB3DpBg/youtube-1.png"
                                    width="18"
                                    height="18"
                                    alt="Youtube"
                                    style="display: block; border: 0; opacity: 0.8;"
                                  />
                                </a>
                              </td>
                              <td>
                                <a href={SOCIAL.flickr} target="_blank" style="text-decoration: none;">
                                  <img
                                    src="https://i.ibb.co/8gHYJ0V4/flickr-1.png"
                                    width="18"
                                    height="18"
                                    alt="Flickr"
                                    style="display: block; border: 0; opacity: 0.8;"
                                  />
                                </a>
                              </td>
                            </tr>
                          </tbody>
                    </table>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <!-- COPY BUTTON -->
          <div class="mt-6">
            <button
              on:click={copySignature}
              class="w-full group relative px-6 py-4 bg-gradient-to-r from-gray-900 to-black hover:from-gray-800 hover:to-gray-900 text-white font-semibold rounded-xl shadow-2xl hover:shadow-3xl transition-all duration-500 flex items-center justify-center gap-3 overflow-hidden"
            >
              <div class="absolute inset-0 bg-gradient-to-r from-cyan-500/10 via-blue-500/10 to-cyan-500/10 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700"></div>
              
              <span class="relative z-10 flex items-center gap-3">
                {#if copied}
                  <div class="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center">
                    <svg class="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path>
                    </svg>
                  </div>
                  <span class="text-emerald-300 font-bold">KOPYALANDI!</span>
                {:else}
                  <svg class="w-5 h-5 text-cyan-400 group-hover:rotate-12 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path>
                  </svg>
                  <span class="group-hover:translate-x-1 transition-transform">İMZAYI KOPYALA</span>
                {/if}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- MODERN LOGIN MODAL -->
  {#if showLogin}
    <div
      transition:fade
      class="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xl flex items-center justify-center p-4"
    >
      <div
        class="bg-gradient-to-br from-gray-900/80 to-black/80 border border-white/10 p-8 rounded-3xl w-full max-w-md relative shadow-2xl"
      >
        <button
          on:click={() => (showLogin = false)}
          class="absolute top-4 right-4 text-white/30 hover:text-white transition-colors p-1"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
          </svg>
        </button>
        
        <div class="mb-6">
          <h3 class="text-xl font-bold text-white mb-2">Sisteme Giriş</h3>
          <p class="text-white/50 text-sm">
            Kurumsal bilgilerinizi otomatik getirmek için giriş yapın
          </p>
        </div>
        
        <div class="space-y-4">
          <div>
            <label class="text-xs text-white/50 font-medium mb-1.5 block">Kullanıcı Adı</label>
            <input
              type="text"
              bind:value={auth.email}
              class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:bg-white/10 focus:border-cyan-400/50 transition-all text-sm"
              placeholder="E-posta adresiniz"
            />
          </div>
          
          <div>
            <label class="text-xs text-white/50 font-medium mb-1.5 block">Şifre</label>
            <input
              type="password"
              bind:value={auth.password}
              class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:bg-white/10 focus:border-cyan-400/50 transition-all text-sm"
              placeholder="Şifreniz"
            />
          </div>
        </div>
        
        <button
          on:click={handleLogin}
          disabled={isLoading}
          class="w-full mt-8 py-3.5 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-semibold rounded-xl transition-all duration-300 shadow-lg hover:shadow-xl flex items-center justify-center gap-2"
        >
          {#if isLoading}
            <svg class="animate-spin w-5 h-5 text-white" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span>GİRİŞ YAPILIYOR...</span>
          {:else}
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1"></path>
            </svg>
            <span>GİRİŞ YAP</span>
          {/if}
        </button>
      </div>
    </div>
  {/if}
</div>

<style>
  /* RESET */
  html, body {
    margin: 0;
    padding: 0;
    overflow: hidden;
    width: 100%;
    height: 100%;
  }

  /* 2025 DESIGN ELEMENTS */
  @property --gradient-angle {
    syntax: "<angle>";
    initial-value: 0deg;
    inherits: false;
  }

  .gradient-border {
    position: relative;
    background: linear-gradient(var(--gradient-angle), #06b6d4, #3b82f6, #06b6d4);
    animation: rotate 3s linear infinite;
  }

  @keyframes rotate {
    to { --gradient-angle: 360deg; }
  }

  @keyframes pulse-slow {
    0%, 100% { opacity: 0.05; }
    50% { opacity: 0.1; }
  }

  .animate-pulse-slow {
    animation: pulse-slow 4s ease-in-out infinite;
  }

  /* RESPONSIVE ADJUSTMENTS */
  @media (max-width: 1024px) {
    .min-h-\[600px\] {
      min-height: auto;
    }
    
    .signature-preview {
      transform: scale(0.9) !important;
    }
  }

  @media (max-width: 768px) {
    .grid.grid-cols-1.lg\:grid-cols-12 {
      display: flex;
      flex-direction: column;
    }
    
    .lg\:col-span-5 {
      border-right: none !important;
      border-bottom: 1px solid rgba(255, 255, 255, 0.05);
    }
    
    .signature-preview {
      transform: scale(0.85) !important;
    }
    
    .glass-card {
      border-radius: 1rem !important;
    }
  }

  @media (max-width: 480px) {
    .signature-preview {
      transform: scale(0.75) !important;
    }
    
    .grid.grid-cols-2 {
      grid-template-columns: 1fr !important;
    }
    
    button, input, select {
      font-size: 14px !important;
    }
  }

  /* SMOOTH ANIMATIONS */
  .transition-all {
    transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }

  /* GLASS EFFECT ENHANCEMENT */
  .backdrop-blur-\[40px\] {
    backdrop-filter: blur(40px);
    -webkit-backdrop-filter: blur(40px);
  }

  /* HOVER EFFECTS */
  .hover-lift {
    transition: transform 0.3s ease;
  }
  
  .hover-lift:hover {
    transform: translateY(-2px);
  }

  /* FOCUS STATES */
  input:focus, select:focus {
    box-shadow: 0 0 0 3px rgba(6, 182, 212, 0.1);
  }

  /* SCROLLBAR HIDDEN */
  .no-scrollbar {
    -ms-overflow-style: none;
    scrollbar-width: none;
  }
  
  .no-scrollbar::-webkit-scrollbar {
    display: none;
  }

  /* PRINT OPTIMIZATION */
  @media print {
    body * {
      visibility: hidden;
    }
    
    #signature-html,
    #signature-html * {
      visibility: visible;
    }
    
    #signature-html {
      position: absolute;
      left: 0;
      top: 0;
      transform: none !important;
    }
  }
</style>