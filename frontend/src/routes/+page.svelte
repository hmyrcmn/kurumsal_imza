<script>
  import { onMount } from 'svelte';
  import { fade, slide, scale } from 'svelte/transition';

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

  const MAPS_ICON = "https://cdn-icons-png.flaticon.com/512/684/684908.png";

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
  
  let jobTitlesList = []; 
  let unitsList = FALLBACK_UNITS; 
  let locationsList = [];

  let selectedTitleId = "";
  let customTitleInput = "";
  let selectedUnitName = "";
  let locationId = ""; 
  let addressText = "";
  let phoneText = "";
  let faxText = "";

  let isEmailEdited = false;
  let showLogin = false;
  let isLoggedIn = false;
  let isLoading = false;
  let copied = false;
  let auth = { email: "", password: "", token: "" };
  
  let showNotification = false;
  let notificationMessage = "";
  let notificationType = "success";

  // --- 3. MANTIK VE HESAPLAMALAR ---
  $: selectedTitleObj = jobTitlesList.find(j => j.id == selectedTitleId);
  
  $: displayTitle = (selectedTitleId === 'other') 
      ? customTitleInput 
      : (selectedTitleObj ? `${selectedTitleObj.titleTR}${selectedTitleObj.titleEN ? ' / ' + selectedTitleObj.titleEN : ''}` : "");

  $: showUnitSelect = (selectedTitleId === 'other') || (selectedTitleObj && UNIT_TRIGGER_KEYWORDS.some(k => selectedTitleObj.titleTR.includes(k)));

  $: if (!showUnitSelect && selectedTitleId !== 'other') {
      selectedUnitName = "";
  }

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

  const trToEn = (t) => t?.replace(/ğ/g,"g").replace(/Ğ/g,"G").replace(/ü/g,"u").replace(/Ü/g,"U").replace(/ş/g,"s").replace(/Ş/g,"S").replace(/ı/g,"i").replace(/İ/g,"i").replace(/ö/g,"o").replace(/Ö/g,"O").replace(/ç/g,"c").replace(/Ç/g,"C").replace(/\s+/g,"").toLowerCase() || "";

  $: if (name && surname && !isEmailEdited) {
    const cleanName = trToEn(formattedName).toLowerCase().replace(/\s+/g, '');
    const cleanSurname = trToEn(formattedSurname).toLowerCase().replace(/\s+/g, '');
    email = `${cleanName}.${cleanSurname}@${EMAIL_DOMAIN}`.replace(/\.{2,}/g, '.');
  }

  function handleLocationChange() {
    const loc = locationsList.find(l => l.id == locationId);
    if (loc) {
      addressText = loc.adress || "";
      phoneText = loc.fixedPhone || "";
      faxText = loc.fax || "";
    }
  }

  $: mapsUrl = addressText ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressText)}` : '#';

  // --- 4. NOTIFICATION SYSTEM ---
  function showNotificationMessage(message, type = "success") {
    notificationMessage = message;
    notificationType = type;
    showNotification = true;
    
    setTimeout(() => {
      showNotification = false;
    }, 3000);
  }

  // --- 5. API ---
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
    if(!auth.email || !auth.password) {
      showNotificationMessage("Lütfen bilgilerinizi giriniz.", "error");
      return;
    }
    
    isLoading = true;
    try {
      const res = await fetch(`${API_URL}/api/auth/local`, {
        method: 'POST', 
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ identifier: auth.email, password: auth.password })
      });
      
      const data = await res.json();
      
      if(data.jwt) {
        auth.token = data.jwt; 
        isLoggedIn = true; 
        showLogin = false;
        localStorage.setItem('strapi_jwt', data.jwt);
        
        showNotificationMessage("Başarıyla giriş yapıldı! Bilgileriniz getiriliyor...", "success");
        await fetchUserInfo();
      } else { 
        showNotificationMessage("Giriş başarısız. Lütfen bilgilerinizi kontrol edin.", "error");
      }
    } catch(e) { 
      showNotificationMessage("Sunucu hatası. Lütfen daha sonra tekrar deneyin.", "error");
    } finally { 
      isLoading = false; 
    }
  }

  async function fetchUserInfo() {
    if (!auth.token) {
      showLogin = true;
      return;
    }
    
    isLoading = true;
    try {
      const meRes = await fetch(`${API_URL}/api/users/me`, { 
        headers: { Authorization: `Bearer ${auth.token}` } 
      });
      
      if (!meRes.ok) throw new Error("API hatası");
      
      const meData = await meRes.json();
      
      const fullRes = await fetch(`${API_URL}/api/users/${meData.id}?populate=*`, { 
        headers: { Authorization: `Bearer ${auth.token}` } 
      });
      
      if (!fullRes.ok) throw new Error("Detaylı bilgi alınamadı");
      
      let user = await fullRes.json();
      
      name = formatNameStandard(user.name || "");
      surname = formatNameStandard(user.surname || "");
      extension = user.extension || "";
      
      if(user.email) { 
        email = user.email; 
        isEmailEdited = true; 
      }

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

      showNotificationMessage("✓ Bilgileriniz başarıyla getirildi!", "success");

    } catch(e) { 
      console.error("❌ Kullanıcı bilgileri getirilirken hata:", e); 
      
      if(e.message.includes("Forbidden")) {
        showNotificationMessage("Oturum süreniz dolmuş. Lütfen tekrar giriş yapın.", "error");
        handleLogout();
      } else {
        showNotificationMessage("Bilgiler getirilirken hata oluştu. Lütfen tekrar deneyin.", "error");
      }
    } finally { 
      isLoading = false; 
    }
  }

  function handleGetUserInfo() {
    if (!isLoggedIn) {
      showLogin = true;
      showNotificationMessage("Bilgilerinizi getirmek için lütfen giriş yapın.", "info");
    } else {
      fetchUserInfo();
    }
  }

  function handleLogout() {
    auth.token = ""; 
    isLoggedIn = false; 
    localStorage.removeItem('strapi_jwt');
    name = ""; 
    surname = ""; 
    email = ""; 
    selectedTitleId = ""; 
    selectedUnitName = ""; 
    addressText = "";
    isEmailEdited = false;
    
    showNotificationMessage("Başarıyla çıkış yapıldı.", "info");
  }

  // RESPONSIVE İMZA KOPYALAMA
  function copySignature() {
    const signatureHTML = `
<!-- YEE İMZA ŞABLONU -->
<table cellpadding="0" cellspacing="0" border="0" width="100%" style="font-family: Arial, Helvetica, sans-serif; font-size: 13px; color: #333333; line-height: 1.3; max-width: 620px; border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt;">
  <tbody>
    <tr>
      <td valign="top" style="padding-right: 20px; width: 130px; border-right: 2px solid #0891b2; vertical-align: middle;">
        <a href="https://yee.org.tr" target="_blank" style="text-decoration: none; display: block;">
          <img src="https://www.yee.org.tr/Signature/img/imza_01_yeni.png" style="display: block; border: 0; max-width: 110px; height: auto;" alt="YEE Logo" />
        </a>
      </td>

      <td valign="top" style="padding-left: 20px; width: 470px;">
        <div style="font-family: Arial, sans-serif; font-size: 16px; font-weight: bold; color: #164e63; margin: 0; padding-bottom: 3px; white-space: nowrap;">
          ${formattedName || 'Ad'} <span style="text-transform: uppercase;">${formattedSurname || 'SOYAD'}</span>
        </div>

        <div style="font-family: Arial, sans-serif; font-size: 14px; color: #0891b2; font-weight: bold; margin: 0; padding-bottom: 5px; line-height: 1.3; max-width: 460px; word-wrap: break-word;">
          ${displayTitle || 'Unvan'}
        </div>

        ${selectedUnitName ? `
        <div style="font-family: Arial, sans-serif; font-size: 12px; color: #64748b; font-weight: bold; margin: 0; padding-bottom: 10px; max-width: 460px; word-wrap: break-word;">
          ${selectedUnitName}
        </div>
        ` : '<div style="height: 10px; font-size: 1px; line-height: 1px;">&nbsp;</div>'}

        <div style="border-top: 1px solid #e2e8f0; height: 6px; font-size: 1px; line-height: 1px;">&nbsp;</div>

        <div style="font-family: Arial, sans-serif; font-size: 11px; color: #334155; margin-bottom: 6px; max-width: 460px;">
          <span style="color: #0891b2; font-weight: bold;">Adres:</span>
          ${addressText ? addressText.replace(/\n/g, '<br/>') : 'Lokasyon seçiniz'}
          ${addressText ? `&nbsp;<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressText)}" target="_blank" style="text-decoration: none; border: none; display: inline-block;" title="Haritada göster"><img src="${MAPS_ICON}" width="12" height="12" alt="Google Maps" style="vertical-align: middle; border: 0; margin-left: 3px;" /></a>` : ''}
        </div>

        <div style="font-family: Arial, sans-serif; font-size: 11px; color: #334155; line-height: 1.5; margin-bottom: 10px; max-width: 460px;">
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
              <td style="padding-right: 5px; padding-bottom: 0;">
                <a href="${SOCIAL.facebook}" target="_blank" style="text-decoration: none;">
                  <img src="https://i.ibb.co/GvKg09zZ/facebook-1.png" width="18" height="18" alt="Facebook" style="display: block; border: 0;" />
                </a>
              </td>
              <td style="padding-right: 5px; padding-bottom: 0;">
                <a href="${SOCIAL.twitter}" target="_blank" style="text-decoration: none;">
                  <img src="https://i.ibb.co/hFWYpgNK/twitter-1.png" width="18" height="18" alt="Twitter" style="display: block; border: 0;" />
                </a>
              </td>
              <td style="padding-right: 5px; padding-bottom: 0;">
                <a href="${SOCIAL.instagram}" target="_blank" style="text-decoration: none;">
                  <img src="https://i.ibb.co/0R9FRHjc/instagram-1.png" width="18" height="18" alt="Instagram" style="display: block; border: 0;" />
                </a>
              </td>
              <td style="padding-right: 5px; padding-bottom: 0;">
                <a href="${SOCIAL.youtube}" target="_blank" style="text-decoration: none;">
                  <img src="https://i.ibb.co/0yB3DpBg/youtube-1.png" width="18" height="18" alt="Youtube" style="display: block; border: 0;" />
                </a>
              </td>
              <td style="padding-bottom: 0;">
                <a href="${SOCIAL.flickr}" target="_blank" style="text-decoration: none;">
                  <img src="https://i.ibb.co/8gHYJ0V4/flickr-1.png" width="18" height="18" alt="Flickr" style="display: block; border: 0;" />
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
        showNotificationMessage("✓ İmza başarıyla kopyalandı! Outlook'a yapıştırabilirsiniz.", "success");
        
        const copyBtn = document.querySelector('.copy-btn');
        if (copyBtn) {
          copyBtn.classList.add('copied-animation');
          setTimeout(() => {
            copyBtn.classList.remove('copied-animation');
          }, 2000);
        }
        setTimeout(() => copied = false, 2500);
      } else {
        showNotificationMessage("Kopyalama başarısız. Lütfen tekrar deneyin.", "error");
      }
    } catch (err) {
      console.error('Kopyalama hatası:', err);
      showNotificationMessage("Kopyalama sırasında bir hata oluştu.", "error");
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
       
       setTimeout(() => {
         showNotificationMessage("İmza Oluşturucu'ya hoş geldiniz! Bilgilerinizi girin veya giriş yapın.", "info");
       }, 1000);
       
    } catch(e) {
      console.error("Başlangıç verileri yüklenirken hata:", e);
      showNotificationMessage("Başlangıç verileri yüklenirken hata oluştu.", "error");
    }
    
    const token = localStorage.getItem('strapi_jwt');
    if(token) { 
      auth.token = token; 
      isLoggedIn = true; 
      fetchUserInfo();
    }
  });

  const glassCard = "bg-white/5 backdrop-blur-[40px] border border-white/10 rounded-xl lg:rounded-2xl shadow-xl overflow-hidden";
  const inputStyle = "w-full bg-black/10 border border-white/5 rounded-lg px-3 py-2.5 text-white placeholder-white/20 focus:outline-none focus:bg-black/20 focus:border-cyan-500/30 transition-all duration-300 text-xs lg:text-sm";
  const labelStyle = "text-[9px] lg:text-[10px] font-semibold text-cyan-400/70 uppercase tracking-widest mb-1.5 block";
  const buttonStyle = "bg-gradient-to-r from-cyan-600/90 to-blue-600/90 hover:from-cyan-500 hover:to-blue-500 text-white px-3.5 py-2 rounded-lg text-xs font-medium transition-all duration-300 shadow-lg hover:shadow-xl hover:-translate-y-0.5 border border-white/10";
</script>

<div
  class="min-h-screen w-full bg-gradient-to-br from-gray-900 via-black to-gray-900 font-sans text-white flex items-center justify-center p-2 lg:p-4 relative overflow-hidden"
>
  <!-- BACKGROUND EFFECTS -->
  <div class="fixed inset-0 pointer-events-none">
    <div class="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-cyan-500/20 to-transparent"></div>
    <div class="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-blue-500/20 to-transparent"></div>
    
    <!-- Subtle grid pattern -->
    <div class="absolute inset-0 opacity-[0.02]" style="
      background-image: 
        linear-gradient(to right, #ffffff 1px, transparent 1px),
        linear-gradient(to bottom, #ffffff 1px, transparent 1px);
      background-size: 40px 40px;
    "></div>
    
    <!-- Animated gradient orbs -->
    <div class="absolute top-1/4 left-1/4 w-64 h-64 bg-cyan-500/5 rounded-full blur-3xl animate-pulse-slow"></div>
    <div class="absolute bottom-1/4 right-1/4 w-64 h-64 bg-blue-500/5 rounded-full blur-3xl animate-pulse-slower"></div>
  </div>

  <!-- NOTIFICATION SYSTEM -->
  {#if showNotification}
    <div 
      class="fixed top-4 left-1/2 transform -translate-x-1/2 z-[1000] w-full max-w-md px-4"
      in:slide="{{duration: 300, y: -20}}"
      out:fade="{{duration: 300}}"
    >
      <div class="
        {notificationType === 'success' ? 'bg-gradient-to-r from-emerald-900/90 to-emerald-800/90 border-emerald-700/50' : 
         notificationType === 'error' ? 'bg-gradient-to-r from-rose-900/90 to-rose-800/90 border-rose-700/50' :
         'bg-gradient-to-r from-slate-800/90 to-slate-700/90 border-slate-600/50'}
        backdrop-blur-xl border rounded-xl p-3 shadow-2xl
        flex items-center gap-3 animate-notification-in
      ">
        <div class="flex-shrink-0">
          {#if notificationType === 'success'}
            <div class="w-6 h-6 rounded-full bg-emerald-500/20 flex items-center justify-center">
              <svg class="w-3.5 h-3.5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
              </svg>
            </div>
          {:else if notificationType === 'error'}
            <div class="w-6 h-6 rounded-full bg-rose-500/20 flex items-center justify-center">
              <svg class="w-3.5 h-3.5 text-rose-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
          {:else}
            <div class="w-6 h-6 rounded-full bg-slate-500/20 flex items-center justify-center">
              <svg class="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          {/if}
        </div>
        <div class="flex-1">
          <p class="text-xs font-medium">{notificationMessage}</p>
        </div>
        <button
          on:click={() => showNotification = false}
          class="flex-shrink-0 text-white/30 hover:text-white transition-colors"
        >
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  {/if}

  <!-- HEADER -->
  <div class="absolute top-3 lg:top-4 left-0 right-0 px-3 lg:px-6 z-50 flex justify-between items-center">
    <div class="flex items-center gap-2.5">
      <div class="w-8 h-8 lg:w-9 lg:h-9 rounded-lg bg-gradient-to-br from-cyan-900/20 to-blue-900/20 backdrop-blur-sm border border-white/5 flex items-center justify-center shadow-lg">
        <img
          src="https://www.yee.org.tr/Signature/img/imza_01_yeni.png"
          alt="Yunus Emre Enstitüsü"
          class="h-5 lg:h-5.5 w-auto object-contain filter brightness-125"
        />
      </div>
      <div>
        <h1 class="text-xs lg:text-sm font-light text-white tracking-wider">İMZA OLUŞTURUCU</h1>
        <p class="text-[8px] lg:text-[9px] text-cyan-400/60 font-light tracking-widest">YUNUS EMRE ENSTİTÜSÜ</p>
      </div>
    </div>

    <div class="flex items-center gap-2">
      {#if isLoggedIn}
        <div class="flex items-center gap-2">
          <div class="text-right hidden md:block">
            <div class="text-xs font-light text-white/90">
              {#if name || surname}
                {formattedName} {formattedSurname}
              {:else if auth.email}
                {auth.email.split('@')[0]}
              {/if}
            </div>
            <div class="text-[8px] text-cyan-400/50 font-light">OTURUM AÇIK</div>
          </div>

          <button
            on:click={handleLogout}
            class="group relative px-2.5 lg:px-3 py-1 lg:py-1.5 rounded-md bg-gradient-to-r from-rose-900/30 to-rose-800/30 hover:from-rose-800 hover:to-rose-700 border border-rose-700/30 hover:border-rose-600/50 text-rose-300 hover:text-white text-xs font-medium transition-all duration-300 flex items-center gap-1.5 shadow-lg hover:shadow-xl"
          >
            <svg class="w-3 h-3 group-hover:rotate-90 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            <span class="hidden sm:inline">Çıkış</span>
          </button>
        </div>
      {:else}
        <button
          on:click={() => (showLogin = true)}
          class="group relative px-2.5 lg:px-3 py-1 lg:py-1.5 rounded-md bg-gradient-to-r from-cyan-900/30 to-blue-900/30 hover:from-cyan-800 hover:to-blue-800 border border-cyan-700/30 hover:border-cyan-600/50 text-cyan-300 hover:text-white text-xs font-medium transition-all duration-300 flex items-center gap-1.5 shadow-lg hover:shadow-xl"
        >
          <svg class="w-3 h-3 group-hover:scale-110 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
          </svg>
          <span>Giriş</span>
        </button>
      {/if}
    </div>
  </div>

  <!-- MAIN CONTENT -->
  <div class="w-full max-w-6xl mt-16 lg:mt-20 px-2 lg:px-0">
    <div class="{glassCard} w-full grid grid-cols-1 lg:grid-cols-12">
      
      <!-- LEFT: FORM PANEL -->
      <div class="lg:col-span-5 p-3 lg:p-6 border-r border-white/5 bg-gradient-to-b from-white/5 to-transparent">
        <div class="mb-4 lg:mb-6 flex justify-between items-center">
          <div>
            <h2 class="text-sm lg:text-base font-light text-white tracking-wider mb-1 flex items-center gap-1.5">
              <span class="w-1.5 h-4 bg-gradient-to-b from-cyan-500 to-blue-500 rounded-full"></span>
              BİLGİLERİ DÜZENLE
            </h2>
            <p class="text-[10px] text-white/40 font-light">Form alanlarını doldurun veya otomatik getirin</p>
          </div>
          
          <button
            on:click={handleGetUserInfo}
            class="{buttonStyle} flex items-center gap-2 group relative overflow-hidden text-xs"
            disabled={isLoading}
          >
            {#if isLoading}
              <svg class="animate-spin h-3.5 w-3.5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <span>Yükleniyor...</span>
            {:else}
              <svg class="w-3.5 h-3.5 group-hover:rotate-180 transition-transform duration-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>Bilgilerimi Getir</span>
            {/if}
          </button>
        </div>

        <div class="space-y-3 lg:space-y-4">
          <!-- Name Fields -->
          <div class="grid grid-cols-2 gap-2.5 lg:gap-3">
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

          <!-- Email -->
          <div>
            <label class={labelStyle}>E-Posta Adresi</label>
            <input
              bind:value={email}
              on:input={() => (isEmailEdited = true)}
              class="{inputStyle}"
              placeholder="ad.soyad@yee.org.tr"
            />
          </div>

          <!-- Title -->
          <div>
            <label class={labelStyle}>Unvan</label>
            <div class="relative">
              <select
                bind:value={selectedTitleId}
                class="{inputStyle} appearance-none cursor-pointer pr-10"
              >
                <option value="" disabled selected>Listeden seçiniz...</option>
                {#each jobTitlesList as job}
                  <option value={job.id} class="bg-gray-900">
                    {job.titleTR}
                    {job.titleEN ? `/ ${job.titleEN}` : ''}
                  </option>
                {/each}
                <option value="other" class="bg-gray-900 font-medium text-cyan-400">— Diğer / Manuel Giriş —</option>
              </select>
              <div class="absolute right-3 top-1/2 -translate-y-1/2 text-white/20 pointer-events-none">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>
          </div>

          <!-- Custom Title -->
          {#if selectedTitleId === 'other'}
            <div transition:slide>
              <label class={labelStyle}>Unvan Yazınız</label>
              <input
                bind:value={customTitleInput}
                placeholder="Örn: Proje Koordinatörü"
                class="{inputStyle} border-cyan-500/30"
              />
            </div>
          {/if}

          <!-- Unit Selection -->
          {#if showUnitSelect}
            <div transition:slide class="rounded-lg bg-gradient-to-r from-cyan-900/5 to-blue-900/5 border border-cyan-500/10 p-2.5">
              <label class="{labelStyle}">Birim</label>
              <div class="relative">
                <select
                  bind:value={selectedUnitName}
                  class="w-full bg-black/20 border border-cyan-500/20 rounded-lg px-3 py-2.5 text-white placeholder-white/20 focus:outline-none focus:bg-black/30 focus:border-cyan-500/30 transition-all duration-300 text-xs appearance-none cursor-pointer pr-10"
                >
                  <option value="">Birim seçiniz...</option>
                  {#each unitsList as unit}
                    <option value={unit} class="bg-gray-900">{unit}</option>
                  {/each}
                </select>
                <div class="absolute right-3 top-1/2 -translate-y-1/2 text-white/20 pointer-events-none">
                  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
            </div>
          {/if}

          <!-- Location -->
          <div>
            <label class={labelStyle}>Lokasyon</label>
            <div class="relative">
              <select
                bind:value={locationId}
                on:change={handleLocationChange}
                class="{inputStyle} appearance-none cursor-pointer pr-10"
              >
                {#each locationsList as l}
                  <option value={l.id} class="bg-gray-900">{l.title}</option>
                {/each}
              </select>
              <div class="absolute right-3 top-1/2 -translate-y-1/2 text-white/20 pointer-events-none">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>
          </div>

          <!-- Phone & Extension -->
          <div class="grid grid-cols-2 gap-2.5 lg:gap-3">
            <div>
              <label class={labelStyle}>Telefon</label>
              <input
                bind:value={phoneText}
                class="{inputStyle}"
                placeholder="+90 312 123 45 67"
              />
            </div>
           	<div>
							<label class={labelStyle}>Dahili</label>
							<input
								type="tel"
								value={extension}
								on:input={(e) => {
									// Sadece rakamları koru ve maksimum 5 karaktere sınırla
									const numericValue = e.target.value.replace(/[^0-9]/g, '');
									extension = numericValue.slice(0, 5); // maxlength kontrolü
								}}
								on:keypress={(e) => {
									// Klavye ile harf girişini engelle
									if (!/[0-9]/.test(e.key)) {
										e.preventDefault();
									}
								}}
								class={inputStyle}
								placeholder="1234"
								maxlength="5"
								inputmode="numeric"
								pattern="[0-9]*"
								autocomplete="off"
							/>
						</div>
          </div>
        </div>
      </div>

      <!-- RIGHT: PREVIEW PANEL -->
      <div class="lg:col-span-7 bg-gradient-to-br from-slate-50 to-white flex flex-col items-center justify-center p-3 lg:p-6">
        <div class="w-full max-w-2xl">
          <!-- Preview Header -->
          <div class="mb-4 flex items-center justify-between">
            <div>
              <h3 class="text-sm lg:text-base font-light text-slate-800 tracking-wider mb-1">İMZA ÖNİZLEME</h3>
              <p class="text-xs text-slate-500">Mail istemcilerinde nasıl görünecek</p>
            </div>
            <div class="w-8 h-8 rounded-md bg-gradient-to-br from-cyan-500 to-blue-500 flex items-center justify-center shadow-lg">
              <svg class="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>

          <!-- Signature Preview -->
          <div class="w-full bg-white p-3 lg:p-4 rounded-xl shadow-xl border border-slate-200 mb-4">
            <div id="signature-html" class="signature-preview">
              <table
                cellpadding="0"
                cellspacing="0"
                border="0"
                style="font-family: Arial, Helvetica, sans-serif; font-size: 13px; color: #333333; line-height: 1.3; width: 100%; max-width: 620px; border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt;"
              >
                <tbody>
                  <tr>
                    <td valign="top" style="padding-right: 20px; width: 130px; border-right: 2px solid #0891b2; vertical-align: middle;">
                      <a href="https://yee.org.tr" target="_blank" style="text-decoration: none; display: block;">
                        <img
                          src="https://www.yee.org.tr/Signature/img/imza_01_yeni.png"
                          style="display: block; border: 0; max-width: 110px; height: auto;"
                          alt="YEE Logo"
                          class="responsive-logo"
                        />
                      </a>
                    </td>

                    <td valign="top" style="padding-left: 20px; width: 490px;">
                      <div style="font-family: Arial, sans-serif; font-size: 16px; line-height: 1.2; font-weight: bold; color: #164e63; margin: 0; padding-bottom: 3px; white-space: nowrap;">
                        {#if formattedName || formattedSurname}
                          {formattedName} <span style="text-transform: uppercase;">{formattedSurname}</span>
                        {:else}
                          Ad SOYAD
                        {/if}
                      </div>

                      <div style="font-family: Arial, sans-serif; font-size: 14px; color: #0891b2; font-weight: bold; margin: 0; padding-bottom: 5px; line-height: 1.3; max-width: 480px; word-wrap: break-word;">
                        {displayTitle || 'Unvan'}
                      </div>

                      {#if selectedUnitName}
                        <div style="font-family: Arial, sans-serif; font-size: 12px; color: #164e63; font-weight: bold; margin: 0; padding-bottom: 10px; max-width: 480px; word-wrap: break-word;">
                          {selectedUnitName}
                        </div>
                      {:else}
                        <div style="height: 10px; font-size: 1px; line-height: 1px;">&nbsp;</div>
                      {/if}
                      
                      <div style="border-top: 1px solid #e2e8f0; height: 6px; font-size: 1px; line-height: 1px;">&nbsp;</div>

                      <!-- ADRES ALANI - GOOGLE MAPS LOGOSU EKLENDİ -->
                      <div style="font-family: Arial, sans-serif; font-size: 11px; color: #334155; margin-bottom: 6px; max-width: 480px;">
                        <span style="color: #0891b2; font-weight: bold;">Adres:</span>
                        {@html addressText ? addressText.replace(/\n/g, '<br/>') : 'Lokasyon seçiniz'}
                        
                        {#if addressText}
                          &nbsp;
                          <a
                            href={mapsUrl}
                            target="_blank"
                            style="text-decoration: none; border: none; display: inline-block;"
                            title="Haritada göster"
                          >
                            <img
                              src={MAPS_ICON}
                              width="12"
                              height="12"
                              alt="Google Maps"
                              style="vertical-align: middle; border: 0; margin-left: 3px;"
                            />
                          </a>
                        {/if}
                      </div>

                      <div style="font-family: Arial, sans-serif; font-size: 11px; color: #334155; line-height: 1.5; margin-bottom: 10px; max-width: 480px;">
                        <span style="color: #0891b2; font-weight: bold;">Tel:</span>
                        {phoneText || 'Telefon'}
                        {#if extension}
                          / {extension}
                        {/if}
                        {#if faxText}
                          &nbsp;<span style="color: #cbd5e1;">|</span>&nbsp;<span style="color: #0891b2; font-weight: bold;">Faks:</span> {faxText}
                        {/if}
                        <br />
                        <span style="color: #0891b2; font-weight: bold;">Web:</span>
                        <a href={`https://${SOCIAL.web}`} style="color:#06b6d4; text-decoration:none;">{SOCIAL.web}</a>
                        &nbsp;<span style="color: #cbd5e1;">|</span>&nbsp;
                        <span style="color: #0891b2; font-weight: bold;">E-Posta:</span>
                        <a href="mailto:{email}" style="color:#06b6d4; text-decoration:none;">{email || 'email@yee.org.tr'}</a>
                      </div>

                      <table cellpadding="0" cellspacing="0" border="0" style="border-spacing: 0;">
                        <tbody>
                          <tr>
                            <td style="padding-right: 5px; padding-bottom: 0;">
                              <a href={SOCIAL.facebook} target="_blank" style="text-decoration: none;">
                                <img
                                  src="https://i.ibb.co/GvKg09zZ/facebook-1.png"
                                  width="18"
                                  height="18"
                                  alt="Facebook"
                                  style="display: block; border: 0;"
                                />
                              </a>
                            </td>
                            <td style="padding-right: 5px; padding-bottom: 0;">
                              <a href={SOCIAL.twitter} target="_blank" style="text-decoration: none;">
                                <img
                                  src="https://i.ibb.co/hFWYpgNK/twitter-1.png"
                                  width="18"
                                  height="18"
                                  alt="Twitter"
                                  style="display: block; border: 0;"
                                />
                              </a>
                            </td>
                            <td style="padding-right: 5px; padding-bottom: 0;">
                              <a href={SOCIAL.instagram} target="_blank" style="text-decoration: none;">
                                <img
                                  src="https://i.ibb.co/0R9FRHjc/instagram-1.png"
                                  width="18"
                                  height="18"
                                  alt="Instagram"
                                  style="display: block; border: 0;"
                                />
                              </a>
                            </td>
                            <td style="padding-right: 5px; padding-bottom: 0;">
                              <a href={SOCIAL.youtube} target="_blank" style="text-decoration: none;">
                                <img
                                  src="https://i.ibb.co/0yB3DpBg/youtube-1.png"
                                  width="18"
                                  height="18"
                                  alt="Youtube"
                                  style="display: block; border: 0;"
                                />
                              </a>
                            </td>
                            <td style="padding-bottom: 0;">
                              <a href={SOCIAL.flickr} target="_blank" style="text-decoration: none;">
                                <img
                                  src="https://i.ibb.co/8gHYJ0V4/flickr-1.png"
                                  width="18"
                                  height="18"
                                  alt="Flickr"
                                  style="display: block; border: 0;"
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

          <!-- Copy Button -->
          <button
            on:click={copySignature}
            class="copy-btn w-full py-3 bg-gradient-to-r from-slate-900 to-black hover:from-slate-800 hover:to-slate-900 text-white font-medium rounded-lg shadow-xl hover:shadow-2xl transition-all duration-500 flex items-center justify-center gap-2.5 group relative overflow-hidden text-sm"
          >
            <span class="absolute inset-0 bg-gradient-to-r from-cyan-500/10 via-blue-500/10 to-cyan-500/10 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000"></span>
            
            <span class="relative z-10 flex items-center gap-2.5">
              {#if copied}
                <div class="w-5 h-5 rounded-full bg-emerald-500/20 flex items-center justify-center">
                  <svg class="w-3.5 h-3.5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <span class="text-emerald-400 font-medium">KOPYALANDI!</span>
              {:else}
                <div class="w-5 h-5 rounded-full bg-slate-700 flex items-center justify-center group-hover:rotate-12 transition-transform duration-300">
                  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                </div>
                <span class="group-hover:scale-105 transition-transform text-xs lg:text-sm">İMZAYI KOPYALA</span>
              {/if}
            </span>
          </button>
          
          {#if copied}
            <div class="mt-3 text-center">
              <p class="text-xs text-emerald-600 font-medium animate-pulse">✓ İmza panonuza kopyalandı! Outlook'ta yapıştırabilirsiniz.</p>
            </div>
          {/if}
        </div>
      </div>
    </div>
  </div>

  <!-- LOGIN MODAL -->
  {#if showLogin}
    <div
      transition:scale="{{duration: 300}}"
      class="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xl flex items-center justify-center p-4"
    >
      <div
        class="bg-gradient-to-br from-gray-900 to-black border border-white/10 rounded-2xl p-6 w-full max-w-sm relative shadow-2xl"
      >
        <button
          on:click={() => (showLogin = false)}
          class="absolute top-4 right-4 text-white/30 hover:text-white transition-colors"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
        
        <div class="text-center mb-6">
          <div class="w-14 h-14 rounded-xl bg-gradient-to-br from-cyan-900/30 to-blue-900/30 border border-cyan-500/20 flex items-center justify-center mx-auto mb-3">
            <svg class="w-6 h-6 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h3 class="text-lg font-light text-white tracking-wider mb-1.5">GİRİŞ YAP</h3>
          <p class="text-xs text-white/50 font-light">Bilgilerinizi otomatik getirmek için</p>
        </div>
        
        <div class="space-y-3">
          <div>
            <label class="text-[10px] font-medium text-cyan-400/70 uppercase tracking-widest mb-1.5 block">Kullanıcı Adı</label>
            <input
              type="text"
              bind:value={auth.email}
              class="w-full bg-black/30 border border-white/5 rounded-lg px-3 py-2.5 text-white placeholder-white/20 focus:outline-none focus:bg-black/50 focus:border-cyan-500/30 transition-all duration-300 text-sm"
              placeholder="kullanici@yee.org.tr"
            />
          </div>
          
          <div>
            <label class="text-[10px] font-medium text-cyan-400/70 uppercase tracking-widest mb-1.5 block">Şifre</label>
            <input
              type="password"
              bind:value={auth.password}
              class="w-full bg-black/30 border border-white/5 rounded-lg px-3 py-2.5 text-white placeholder-white/20 focus:outline-none focus:bg-black/50 focus:border-cyan-500/30 transition-all duration-300 text-sm"
              placeholder="••••••••"
            />
          </div>
        </div>
        
        <button
          on:click={handleLogin}
          disabled={isLoading}
          class="w-full mt-6 py-3 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-medium rounded-lg transition-all duration-300 shadow-xl hover:shadow-2xl hover:-translate-y-0.5 flex items-center justify-center gap-2 text-sm"
        >
          {#if isLoading}
            <svg class="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span>GİRİŞ YAPILIYOR</span>
          {:else}
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
            </svg>
            <span>GİRİŞ YAP</span>
          {/if}
        </button>
      </div>
    </div>
  {/if}
</div>

<style>
  /* ANİMASYONLAR VE STİLLER */
  @keyframes notification-in {
    0% {
      opacity: 0;
      transform: translateY(-20px) scale(0.95);
    }
    100% {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }

  @keyframes pulse-slow {
    0%, 100% { opacity: 0.05; }
    50% { opacity: 0.1; }
  }

  @keyframes pulse-slower {
    0%, 100% { opacity: 0.05; }
    50% { opacity: 0.08; }
  }

  @keyframes float {
    0%, 100% { transform: translateY(0px); }
    50% { transform: translateY(-8px); }
  }

  @keyframes shimmer {
    0% { background-position: -1000px 0; }
    100% { background-position: 1000px 0; }
  }

  .animate-notification-in {
    animation: notification-in 0.4s cubic-bezier(0.4, 0, 0.2, 1);
  }

  .animate-pulse-slow {
    animation: pulse-slow 4s ease-in-out infinite;
  }

  .animate-pulse-slower {
    animation: pulse-slower 6s ease-in-out infinite;
  }

  .animate-float {
    animation: float 3s ease-in-out infinite;
  }

  .animate-shimmer {
    background: linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent);
    background-size: 1000px 100%;
    animation: shimmer 2s infinite;
  }

  /* GOOGLE MAPS İKON STİLİ */
  .maps-icon {
    transition: all 0.3s ease;
    filter: brightness(0.9);
  }

  .maps-icon:hover {
    transform: scale(1.1);
    filter: brightness(1.2) drop-shadow(0 2px 4px rgba(0, 0, 0, 0.2));
  }

  /* ELİT SCROLLBAR */
  ::-webkit-scrollbar {
    width: 5px;
    height: 5px;
  }

  ::-webkit-scrollbar-track {
    background: rgba(255, 255, 255, 0.02);
    border-radius: 8px;
  }

  ::-webkit-scrollbar-thumb {
    background: linear-gradient(to bottom, rgba(8, 145, 178, 0.4), rgba(6, 182, 212, 0.4));
    border-radius: 8px;
    transition: background 0.3s ease;
  }

  ::-webkit-scrollbar-thumb:hover {
    background: linear-gradient(to bottom, rgba(8, 145, 178, 0.6), rgba(6, 182, 212, 0.6));
  }

  /* ELİT FOCUS STYLES */
  input:focus, select:focus {
    outline: none;
    box-shadow: 0 0 0 2px rgba(8, 145, 178, 0.1), 0 0 15px rgba(8, 145, 178, 0.2);
  }

  /* RESPONSIVE DESIGN */
  @media (max-width: 1024px) {
    .glass-card {
      border-radius: 16px !important;
    }
    
    .signature-preview {
      transform: scale(0.95);
      transform-origin: top left;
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
    
    .lg\:col-span-5, .lg\:col-span-7 {
      width: 100%;
    }
    
    .signature-preview {
      transform: scale(0.9);
      margin: -8px;
    }
    
    .signature-preview table {
      font-size: 11px !important;
    }
    
    .signature-preview td[style*="padding-right: 20px"] {
      padding-right: 15px !important;
      width: 110px !important;
    }
    
    .signature-preview td[style*="padding-left: 20px"] {
      padding-left: 15px !important;
    }
    
    .signature-preview .responsive-logo {
      max-width: 95px !important;
    }
    
    .signature-preview td[style*="width: 490px"] {
      width: 380px !important;
      max-width: 380px !important;
    }
    
    /* Mobilde harita ikonu boyutu */
    .signature-preview img[alt="Google Maps"] {
      width: 10px !important;
      height: 10px !important;
    }
    
    .w-full.max-w-6xl {
      max-width: 95% !important;
    }
  }

  @media (max-width: 480px) {
    .signature-preview {
      transform: scale(0.8);
    }
    
    .signature-preview table {
      font-size: 10px !important;
    }
    
    .signature-preview td[style*="padding-right: 20px"] {
      padding-right: 10px !important;
      width: 90px !important;
    }
    
    .signature-preview td[style*="padding-left: 20px"] {
      padding-left: 10px !important;
    }
    
    .signature-preview .responsive-logo {
      max-width: 80px !important;
    }
    
    .signature-preview td[style*="width: 490px"] {
      width: 320px !important;
      max-width: 320px !important;
    }
    
    .grid.grid-cols-2 {
      grid-template-columns: 1fr !important;
      gap: 12px !important;
    }
    
    /* Mobilde harita ikonu boyutu */
    .signature-preview img[alt="Google Maps"] {
      width: 9px !important;
      height: 9px !important;
    }
    
    .header h1 {
      font-size: 11px !important;
    }
    
    .w-full.max-w-6xl {
      max-width: 100% !important;
    }
  }

  @media (max-width: 360px) {
    .signature-preview {
      transform: scale(0.7);
    }
    
    .header h1 {
      font-size: 10px !important;
    }
    
    .signature-preview td[style*="width: 490px"] {
      width: 280px !important;
      max-width: 280px !important;
    }
  }

  /* TOUCH OPTIMIZATIONS */
  button, input, select {
    min-height: 40px;
    -webkit-tap-highlight-color: transparent;
  }

  /* SMOOTH TRANSITIONS */
  * {
    transition: background-color 0.3s ease, border-color 0.3s ease, transform 0.3s ease;
  }

  /* GRADIENT TEXT EFFECT */
  .gradient-text {
    background: linear-gradient(135deg, #06b6d4, #3b82f6);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }

  /* PRINT STYLES */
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

  /* OUTLOOK COMPATIBILITY */
  .outlook-table {
    border-collapse: collapse;
    mso-table-lspace: 0pt;
    mso-table-rspace: 0pt;
  }

  .outlook-table td {
    mso-table-lspace: 0pt;
    mso-table-rspace: 0pt;
  }

  /* KOPYALAMA ANİMASYONU */
  .copied-animation {
    animation: copied-pulse 0.5s ease-in-out;
  }

  @keyframes copied-pulse {
    0% { transform: scale(1); }
    50% { transform: scale(0.98); }
    100% { transform: scale(1); }
  }
  
  /* UNVAN SATIRI İÇİN ÖZEL STİLLER */
  .title-line {
    max-width: 480px !important;
    word-wrap: break-word !important;
    white-space: normal !important;
    line-height: 1.3 !important;
  }
  
  .unit-line {
    max-width: 480px !important;
    word-wrap: break-word !important;
    white-space: normal !important;
  }
</style>