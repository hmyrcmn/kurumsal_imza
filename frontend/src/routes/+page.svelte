<script>
  import { onMount } from 'svelte';
  import { fade } from 'svelte/transition';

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

  // BU KELİMELERİ İÇEREN UNVANLARDA BİRİM SEÇİMİ ZORUNLU OLUR
  const UNIT_TRIGGER_KEYWORDS = [
    "Danışman", 
    "Büro Personeli", 
    "Uzman", 
    "Koordinatör", 
    "Okutman", 
    "YETKM", 
    "Asistan"
  ];

  // YEDEK BİRİM LİSTESİ (API'den gelmezse kullanılır)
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
  let selectedTitleId = "";     // Dropdown'dan seçilen ID
  let customTitleInput = "";    // Sadece "Diğer" seçilirse aktif
  let selectedUnitName = "";    // Seçilen Birim

  let locationId = ""; 
  let addressText = "";
  let phoneText = "";
  let faxText = "";

  // Kontroller
  let isEmailEdited = false;
  let showLogin = false;
  let isLoggedIn = false;
  let isLoading = false;
  let copied = false;
  let auth = { email: "", password: "", token: "" };

  // --- 3. MANTIK VE HESAPLAMALAR ---

  // A. Unvan Metnini Bul
  $: selectedTitleObj = jobTitlesList.find(j => j.id == selectedTitleId);
  
  // Ekranda Görülecek Unvan (Display Title)
  $: displayTitle = (selectedTitleId === 'other') 
      ? customTitleInput 
      : (selectedTitleObj ? `${selectedTitleObj.titleTR}${selectedTitleObj.titleEN ? ' / ' + selectedTitleObj.titleEN : ''}` : "");

  // B. Birim Seçimi Gösterilsin mi? (KRİTİK KISIM)
  $: showUnitSelect = (selectedTitleId === 'other') || (selectedTitleObj && UNIT_TRIGGER_KEYWORDS.some(k => selectedTitleObj.titleTR.includes(k)));

  // Eğer unvan birim gerektirmiyorsa, birim seçimini sıfırla
  $: if (!showUnitSelect && selectedTitleId !== 'other') {
      selectedUnitName = "";
  }

  // C. STANDART İSİM FORMATLAMA FONKSİYONU
  const formatNameStandard = (str) => {
    if (!str) return '';
    return str
      .toLowerCase()
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
      .trim();
  };

  // İsim ve soyisim için formatlanmış versiyonlar
  $: formattedName = formatNameStandard(name);
  $: formattedSurname = formatNameStandard(surname);

  // D. Otomatik E-Posta (STANDART FORMATTA)
  const trToEn = (t) => t?.replace(/ğ/g,"g").replace(/Ğ/g,"G").replace(/ü/g,"u").replace(/Ü/g,"U").replace(/ş/g,"s").replace(/Ş/g,"S").replace(/ı/g,"i").replace(/İ/g,"i").replace(/ö/g,"o").replace(/Ö/g,"O").replace(/ç/g,"c").replace(/Ç/g,"C").replace(/\s+/g,"").toLowerCase() || "";

  // Hem giriş yapmış hem de giriş yapmamış kullanıcılar için otomatik email oluşturma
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
        await fetchUserInfo();
      } else { alert("Giriş başarısız."); }
    } catch(e) { alert("Sunucu hatası."); } finally { isLoading = false; }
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

    } catch(e) { 
      console.error("❌ Kullanıcı bilgileri getirilirken hata:", e); 
      if(e.message.includes("Forbidden")) handleLogout(); 
      alert("Bilgiler getirilirken hata oluştu. Lütfen tekrar deneyin.");
    } 
    finally { isLoading = false; }
  }

  function handleGetUserInfo() {
    if (!isLoggedIn) {
      showLogin = true;
    } else {
      fetchUserInfo();
    }
  }

  function handleLogout() {
    auth.token = ""; isLoggedIn = false; localStorage.removeItem('strapi_jwt');
    name = ""; surname = ""; email = ""; selectedTitleId = ""; selectedUnitName = ""; addressText="";
    isEmailEdited = false;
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

    // HTML'i kopyalamak için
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
        const copyBtn = document.querySelector('.copy-btn');
        if (copyBtn) {
          copyBtn.classList.add('copied-animation');
          setTimeout(() => {
            copyBtn.classList.remove('copied-animation');
          }, 2000);
        }
        setTimeout(() => copied = false, 2500);
      }
    } catch (err) {
      console.error('Kopyalama hatası:', err);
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

  const glassCard = "bg-white/10 backdrop-blur-[50px] border border-white/20 rounded-[20px] lg:rounded-[30px] shadow-2xl overflow-hidden";
  const inputStyle = "w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:bg-white/20 focus:border-cyan-400 transition-all text-sm lg:text-base";
  const labelStyle = "text-[10px] lg:text-[11px] font-bold text-cyan-300/80 uppercase tracking-widest mb-1.5 block ml-1";
</script>

<div
	class="min-h-screen w-full bg-[#050505] font-sans text-white flex items-center justify-center p-2 lg:p-4 relative overflow-hidden"
>
	<!-- BACKGROUND -->
	<div class="fixed inset-0 pointer-events-none">
		<div
			class="absolute top-[-10%] left-[-10%] w-[300px] h-[300px] lg:w-[600px] lg:h-[600px] bg-cyan-900/20 rounded-full blur-[60px] lg:blur-[120px]"
		></div>
		<div
			class="absolute bottom-[-10%] right-[-10%] w-[300px] h-[300px] lg:w-[600px] lg:h-[600px] bg-blue-900/20 rounded-full blur-[60px] lg:blur-[120px]"
		></div>
	</div>

	<!-- MOBİL FRIENDLY HEADER -->
	<div
		class="absolute top-2 lg:top-4 left-0 right-0 px-2 lg:px-6 z-50 flex justify-between items-center"
	>
		<div class="flex items-center gap-2 lg:gap-3">
			<div
				class="w-8 h-8 lg:w-12 lg:h-12 rounded-lg lg:rounded-xl flex items-center justify-center shadow-xl bg-black/20"
			>
				<img
					src="https://www.yee.org.tr/Signature/img/imza_01_yeni.png"
					alt="Yunus Emre Enstitüsü Logo"
					class="h-5 lg:h-8 w-auto object-contain"
				/>
			</div>
			<div>
				<h1 class="text-xs lg:text-sm font-bold text-white">İmza Oluşturucu</h1>
				<p class="text-[8px] lg:text-[10px] text-white/40">Kurumsal Kimlik</p>
			</div>
		</div>

		<!-- USER AREA -->
		<div class="flex items-center gap-2 lg:gap-3">
			{#if isLoggedIn}
				<div class="flex items-center gap-1 lg:gap-2">
					<div class="text-right hidden sm:block">
						<div class="text-xs font-medium text-white">
							{#if name || surname}
								{formattedName} {formattedSurname}
							{:else if auth.email}
								{auth.email.split('@')[0]}
							{/if}
						</div>
						<div class="text-[9px] text-white/40">Oturum Açık</div>
					</div>

					<button
						on:click={handleLogout}
						class="group relative flex items-center gap-1 bg-gradient-to-r from-red-500/90 to-red-600/90 hover:from-red-600 hover:to-red-700 text-white px-2 lg:px-3 py-1 lg:py-1.5 rounded-full text-xs font-bold transition-all duration-300 shadow-lg hover:shadow-xl"
					>
						<svg
							xmlns="http://www.w3.org/2000/svg"
							class="h-3 w-3"
							fill="none"
							viewBox="0 0 24 24"
							stroke="currentColor"
						>
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
							/>
						</svg>
						<span class="hidden sm:inline text-xs">Çıkış</span>
					</button>
				</div>
			{:else}
				<button
					on:click={() => (showLogin = true)}
					class="group relative flex items-center gap-1 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white px-2 lg:px-3 py-1 lg:py-1.5 rounded-full text-xs font-bold transition-all duration-300 shadow-lg hover:shadow-xl"
				>
					<svg
						xmlns="http://www.w3.org/2000/svg"
						class="h-3 w-3"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
					>
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1"
						/>
					</svg>
					<span class="text-xs">Giriş</span>
				</button>
			{/if}
		</div>
	</div>

	<!-- RESPONSIVE MAIN CONTENT -->
	<div class="w-full max-w-[1200px] px-2 lg:px-0 mt-16 lg:mt-20">
		<div class="{glassCard} w-full grid grid-cols-1 lg:grid-cols-12 relative z-10">
			<!-- LEFT: RESPONSIVE FORM -->
			<div class="lg:col-span-5 p-3 lg:p-6 border-r border-white/10 bg-black/20">
				<!-- USER INFO BUTTON -->
				<div class="mb-4 flex justify-between items-center">
					<h2 class="text-sm lg:text-base font-medium text-white flex items-center gap-2">
						<span class="w-1 h-4 bg-cyan-400 rounded-full block"></span>
						Bilgiler
					</h2>
					<button
						on:click={handleGetUserInfo}
						class="bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white px-3 py-1.5 rounded-full text-xs font-bold transition-all duration-300 shadow-lg hover:shadow-xl flex items-center gap-1"
					>
						{#if isLoading}
							<svg
								class="animate-spin h-3 w-3 text-white"
								xmlns="http://www.w3.org/2000/svg"
								fill="none"
								viewBox="0 0 24 24"
							>
								<circle
									class="opacity-25"
									cx="12"
									cy="12"
									r="10"
									stroke="currentColor"
									stroke-width="4"
								></circle>
								<path
									class="opacity-75"
									fill="currentColor"
									d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
								></path>
							</svg>
							<span class="text-xs">Yükleniyor</span>
						{:else}
							<svg
								xmlns="http://www.w3.org/2000/svg"
								class="h-3 w-3"
								fill="none"
								viewBox="0 0 24 24"
								stroke="currentColor"
							>
								<path
									stroke-linecap="round"
									stroke-linejoin="round"
									stroke-width="2"
									d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
								/>
							</svg>
							<span class="text-xs">Bilgilerimi Getir</span>
						{/if}
					</button>
				</div>

				<div class="space-y-3 lg:space-y-4">
					<!-- NAME -->
					<div class="grid grid-cols-2 gap-2 lg:gap-3">
						<div>
							<label class={labelStyle}>Ad</label>
							<input bind:value={name} class={inputStyle} placeholder="Ad" />
						</div>
						<div>
							<label class={labelStyle}>Soyad</label>
							<input bind:value={surname} class={inputStyle} placeholder="Soyad" />
						</div>
					</div>

					<!-- EMAIL -->
					<div>
						<label class={labelStyle}>E-Posta</label>
						<input
							bind:value={email}
							on:input={() => (isEmailEdited = true)}
							class={inputStyle}
							placeholder="ad.soyad@yee.org.tr"
						/>
					</div>

					<!-- TITLE -->
					<div>
						<label class={labelStyle}>Unvan</label>
						<div class="relative">
							<select
								bind:value={selectedTitleId}
								class="{inputStyle} appearance-none cursor-pointer"
							>
								<option value="" disabled selected>Listeden Seçiniz...</option>
								{#each jobTitlesList as job}
									<option value={job.id} class="bg-[#1a1a1a]">
										{job.titleTR}
										{job.titleEN ? `/ ${job.titleEN}` : ''}
									</option>
								{/each}
								<option value="other" class="bg-[#1a1a1a] font-bold text-cyan-400"
									>-- Diğer --</option
								>
							</select>
							
						</div>
					</div>

					<!-- CUSTOM TITLE -->
					{#if selectedTitleId === 'other'}
						<div transition:fade>
							<label class={labelStyle}>Unvan Yazınız</label>
							<input
								bind:value={customTitleInput}
								placeholder="Örn: Proje Koordinatörü"
								class="{inputStyle} border-cyan-500/50 hover:border-cyan-400"
							/>
						</div>
					{/if}

					<!-- UNIT SELECTION -->
					{#if showUnitSelect}
						<div
							transition:fade
							class="rounded-xl border border-cyan-500/30 bg-gradient-to-br from-cyan-900/10 to-cyan-900/5 p-2"
						>
							<label class={labelStyle}>Birim</label>
							<div class="relative">
								<select
									bind:value={selectedUnitName}
									class="w-full bg-black/40 border border-cyan-500/40 rounded-xl px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:bg-black/60 focus:border-cyan-400 transition-all text-sm appearance-none cursor-pointer"
								>
									<option value="">Birim Seçiniz...</option>
									{#each unitsList as unit}
										<option value={unit} class="bg-[#1a1a1a]">{unit}</option>
									{/each}
								</select>
							
							</div>
						</div>
					{/if}

					<!-- LOCATION -->
					<div>
						<label class={labelStyle}>Lokasyon</label>
						<div class="relative">
							<select
								bind:value={locationId}
								on:change={handleLocationChange}
								class="{inputStyle} appearance-none cursor-pointer"
							>
								{#each locationsList as l}
									<option value={l.id} class="bg-[#1a1a1a]">{l.title}</option>
								{/each}
							</select>
						
						</div>
					</div>

					<!-- PHONE & EXTENSION -->
					<div class="grid grid-cols-2 gap-2 lg:gap-3">
						<div>
							<label class={labelStyle}>Telefon</label>
							<input bind:value={phoneText} class={inputStyle} />
						</div>
						<div>
							<label class={labelStyle}>Dahili</label>
							<input bind:value={extension} class={inputStyle} />
						</div>
					</div>
				</div>
			</div>

			<!-- RIGHT: RESPONSIVE PREVIEW -->
			<div class="lg:col-span-7 bg-[#f8fafc] flex flex-col items-center justify-center p-3 lg:p-6">
				<!-- SIGNATURE PREVIEW -->
				<div
					class="w-full bg-white p-3 lg:p-6 rounded-xl shadow-2xl border border-slate-100 mb-4 overflow-auto"
				>
					<div id="signature-html" class="signature-preview">
						<table
							cellpadding="0"
							cellspacing="0"
							border="0"
							style="font-family: Arial, Helvetica, sans-serif; font-size: 14px; color: #333333; line-height: 1.4; width: 100%; max-width: 600px; border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt;"
						>
							<tbody>
								<tr>
									<!-- RESPONSIVE LOGO -->
									<td
										valign="top"
										style="padding-right: 15px; width: 120px; border-right: 2px solid #0891b2; vertical-align: middle;"
									>
										<a
											href="https://yee.org.tr"
											target="_blank"
											style="text-decoration: none; display: block;"
										>
											<img
												src="https://www.yee.org.tr/Signature/img/imza_01_yeni.png"
												style="display: block; border: 0; max-width: 100px; height: auto;"
												alt="YEE Logo"
												class="responsive-logo"
											/>
										</a>
									</td>

									<td valign="top" style="padding-left: 15px;">
										<div
											style="font-family: Arial, sans-serif; font-size: 16px; line-height: 1.2; font-weight: bold; color: #164e63; margin: 0; padding-bottom: 3px;"
										>
											{#if formattedName || formattedSurname}
												{formattedName}
												<span style="text-transform: uppercase;">{formattedSurname}</span>
											{:else}
												Ad SOYAD
											{/if}
										</div>

										<div
											style="font-family: Arial, sans-serif; font-size: 14px; color: #0891b2; font-weight: bold; margin: 0; padding-bottom: 4px;"
										>
											{displayTitle || 'Unvan'}
										</div>

										{#if selectedUnitName}
											<div
												style="font-family: Arial, sans-serif; font-size: 12px; color: #64748b; font-weight: bold; margin: 0; padding-bottom: 8px;"
											>
												{selectedUnitName}
											</div>
										{:else}
											<div style="height: 8px; font-size: 1px; line-height: 1px;">&nbsp;</div>
										{/if}

										<div
											style="border-top: 1px solid #e2e8f0; height: 6px; font-size: 1px; line-height: 1px;"
										>
											&nbsp;
										</div>

										<div
											style="font-family: Arial, sans-serif; font-size: 11px; color: #334155; margin-bottom: 6px;"
										>
											<span style="color: #0891b2; font-weight: bold;">Adres:</span>
											{@html addressText ? addressText.replace(/\n/g, '<br/>') : 'Lokasyon seçiniz'}
										</div>

										<div
											style="font-family: Arial, sans-serif; font-size: 11px; color: #334155; line-height: 1.4; margin-bottom: 8px;"
										>
											<span style="color: #0891b2; font-weight: bold;">Tel:</span>
											{phoneText || 'Telefon'}
											{#if extension}
												/ {extension}
											{/if}
											<br />
											<span style="color: #0891b2; font-weight: bold;">Web:</span>
											<a href={`https://${SOCIAL.web}`} style="color:#06b6d4; text-decoration:none;"
												>{SOCIAL.web}</a
											>
											&nbsp;<span style="color: #cbd5e1;">|</span>&nbsp;
											<span style="color: #0891b2; font-weight: bold;">E-Posta:</span>
											<a href="mailto:{email}" style="color:#06b6d4; text-decoration:none;"
												>{email || 'email@yee.org.tr'}</a
											>
										</div>

										<table cellpadding="0" cellspacing="0" border="0" style="border-spacing: 0;">
											<tbody>
												<tr>
													<td style="padding-right: 4px;">
														<a
															href={SOCIAL.facebook}
															target="_blank"
															style="text-decoration: none;"
														>
															<img
																src="https://i.ibb.co/GvKg09zZ/facebook-1.png"
																width="16"
																height="16"
																alt="Facebook"
																style="display: block; border: 0;"
															/>
														</a>
													</td>
													<td style="padding-right: 4px;">
														<a href={SOCIAL.twitter} target="_blank" style="text-decoration: none;">
															<img
																src="https://i.ibb.co/hFWYpgNK/twitter-1.png"
																width="16"
																height="16"
																alt="Twitter"
																style="display: block; border: 0;"
															/>
														</a>
													</td>
													<td style="padding-right: 4px;">
														<a
															href={SOCIAL.instagram}
															target="_blank"
															style="text-decoration: none;"
														>
															<img
																src="https://i.ibb.co/0R9FRHjc/instagram-1.png"
																width="16"
																height="16"
																alt="Instagram"
																style="display: block; border: 0;"
															/>
														</a>
													</td>
													<td style="padding-right: 4px;">
														<a href={SOCIAL.youtube} target="_blank" style="text-decoration: none;">
															<img
																src="https://i.ibb.co/0yB3DpBg/youtube-1.png"
																width="16"
																height="16"
																alt="Youtube"
																style="display: block; border: 0;"
															/>
														</a>
													</td>
													<td>
														<a href={SOCIAL.flickr} target="_blank" style="text-decoration: none;">
															<img
																src="https://i.ibb.co/8gHYJ0V4/flickr-1.png"
																width="16"
																height="16"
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

				<!-- MOBİL FRIENDLY COPY BUTTON -->
				<div class="mt-4 w-full">
					<button
						on:click={copySignature}
						class="copy-btn w-full py-3 lg:py-3.5 bg-gradient-to-r from-slate-900 to-black hover:from-slate-800 hover:to-slate-900 text-white font-bold rounded-xl shadow-xl hover:shadow-2xl transition-all duration-500 flex items-center justify-center gap-2 relative overflow-hidden group"
					>
						<span
							class="absolute inset-0 bg-gradient-to-r from-cyan-500/20 to-blue-500/20 translate-x-[-100%] group-hover:translate-x-0 transition-transform duration-700"
						></span>

						<span class="relative z-10 flex items-center gap-2">
							{#if copied}
								<svg
									class="w-5 h-5 text-green-400 animate-bounce"
									fill="none"
									stroke="currentColor"
									viewBox="0 0 24 24"
								>
									<path
										stroke-linecap="round"
										stroke-linejoin="round"
										stroke-width="2"
										d="M5 13l4 4L19 7"
									></path>
								</svg>
								<span class="text-green-400 font-semibold">KOPYALANDI!</span>
							{:else}
								<svg
									class="w-5 h-5 group-hover:rotate-12 transition-transform"
									fill="none"
									stroke="currentColor"
									viewBox="0 0 24 24"
								>
									<path
										stroke-linecap="round"
										stroke-linejoin="round"
										stroke-width="2"
										d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
									></path>
								</svg>
								<span class="group-hover:scale-105 transition-transform text-sm lg:text-base"
									>İMZAYI KOPYALA</span
								>
							{/if}
						</span>
					</button>

					{#if copied}
						<div class="mt-2 text-center">
							<p class="text-xs text-green-600 animate-pulse">✓ İmza panonuza kopyalandı!</p>
						</div>
					{/if}
				</div>
			</div>
		</div>
	</div>

	<!-- RESPONSIVE LOGIN MODAL -->
	{#if showLogin}
		<div
			transition:fade
			class="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
		>
			<div
				class="bg-[#121212] border border-white/10 p-6 rounded-[20px] lg:rounded-[24px] w-full max-w-[320px] lg:max-w-[360px] relative"
			>
				<button
					on:click={() => (showLogin = false)}
					class="absolute top-4 right-4 text-white/20 hover:text-white transition-colors">✕</button
				>
				<h3 class="text-lg lg:text-xl font-bold text-white text-center mb-2">Giriş Yap</h3>
				<p class="text-white/50 text-xs text-center mb-6">
					Bilgilerinizi otomatik getirmek için giriş yapın
				</p>
				<div class="space-y-3">
					<input
						type="text"
						bind:value={auth.email}
						class="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:bg-black/70 transition-all text-sm"
						placeholder="Kullanıcı Adı"
					/>
					<input
						type="password"
						bind:value={auth.password}
						class="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:bg-black/70 transition-all text-sm"
						placeholder="Şifre"
					/>
				</div>
				<button
					on:click={handleLogin}
					disabled={isLoading}
					class="w-full mt-6 py-3 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold rounded-xl transition-all duration-300 shadow-lg hover:shadow-xl text-sm lg:text-base"
				>
					{isLoading ? 'GİRİŞ YAPILIYOR...' : 'GİRİŞ YAP'}
				</button>
			</div>
		</div>
	{/if}
</div>

<style>
  /* RESET AND BASE STYLES */
  html, body {
    margin: 0;
    padding: 0;
    overflow-x: hidden;
    width: 100%;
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
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }
    
    .lg\:col-span-5, .lg\:col-span-7 {
      width: 100%;
    }
    
    .signature-preview {
      transform: scale(0.85);
      margin: -10px;
    }
    
    .signature-preview table {
      font-size: 12px !important;
    }
    
    .signature-preview td[style*="padding-right: 15px"] {
      padding-right: 10px !important;
      width: 100px !important;
    }
    
    .signature-preview td[style*="padding-left: 15px"] {
      padding-left: 10px !important;
    }
    
    .signature-preview .responsive-logo {
      max-width: 80px !important;
    }
  }

  @media (max-width: 480px) {
    .signature-preview {
      transform: scale(0.75);
    }
    
    .signature-preview table {
      font-size: 10px !important;
    }
    
    .signature-preview td[style*="padding-right: 15px"] {
      padding-right: 8px !important;
      width: 80px !important;
    }
    
    .signature-preview td[style*="padding-left: 15px"] {
      padding-left: 8px !important;
    }
    
    .signature-preview .responsive-logo {
      max-width: 70px !important;
    }
    
    .grid.grid-cols-2 {
      grid-template-columns: 1fr !important;
      gap: 12px !important;
    }
    
    button, input, select {
      font-size: 14px !important;
    }
    
    .copy-btn span {
      font-size: 14px !important;
    }
  }

  @media (max-width: 360px) {
    .signature-preview {
      transform: scale(0.65);
    }
    
    .header h1 {
      font-size: 14px !important;
    }
    
    .header p {
      font-size: 10px !important;
    }
  }

  /* TOUCH FRIENDLY BUTTONS */
  button, input, select {
    min-height: 44px; /* Minimum touch target size */
  }

  /* SMOOTH SCROLLING */
  .signature-preview {
    -webkit-overflow-scrolling: touch;
    overflow-x: auto;
  }

  /* HOVER EFFECTS FOR DESKTOP */
  @media (hover: hover) {
    button:hover {
      transform: translateY(-2px);
    }
    
    input:hover, select:hover {
      border-color: rgba(8, 145, 178, 0.5);
    }
  }

  /* ACTIVE STATES FOR MOBILE */
  button:active {
    transform: scale(0.98);
  }

  /* ANIMATIONS */
  @keyframes fade-in {
    from { opacity: 0; transform: translateY(-10px); }
    to { opacity: 1; transform: translateY(0); }
  }

  @keyframes pulse-gentle {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.7; }
  }

  .animate-fade-in {
    animation: fade-in 0.3s ease-out;
  }

  .copied-animation {
    animation: pulse-gentle 2s ease-in-out;
  }

  /* RESPONSIVE LOGO */
  .responsive-logo {
    max-width: 100px;
    height: auto;
    object-fit: contain;
  }

  /* IMPROVED SCROLLBARS */
  ::-webkit-scrollbar {
    width: 4px;
    height: 4px;
  }

  ::-webkit-scrollbar-track {
    background: rgba(255, 255, 255, 0.05);
    border-radius: 10px;
  }

  ::-webkit-scrollbar-thumb {
    background: rgba(8, 145, 178, 0.5);
    border-radius: 10px;
  }

  ::-webkit-scrollbar-thumb:hover {
    background: rgba(8, 145, 178, 0.8);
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
</style>
