<script>
  import { onMount } from 'svelte';
  import { fade } from 'svelte/transition';

  // --- 1. AYARLAR ---
  const API_URL = "http://localhost:1337"; 
  const EMAIL_DOMAIN = "yee.gov.tr";

  const SOCIAL = {
    web: "www.yee.org.tr",
    facebook: "https://www.facebook.com/yeeorgtr",
    twitter: "https://twitter.com/yeeorgtr",
    instagram: "https://www.instagram.com/yeeorgtr",
    youtube: "https://www.youtube.com/user/yeeorgtr"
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

  // C. Otomatik E-Posta (GİRİŞ YAPMAMIŞ KULLANICILAR İÇİN)
  const trToEn = (t) => t?.replace(/ğ/g,"g").replace(/Ğ/g,"G").replace(/ü/g,"u").replace(/Ü/g,"U").replace(/ş/g,"s").replace(/Ş/g,"S").replace(/ı/g,"i").replace(/İ/g,"i").replace(/ö/g,"o").replace(/Ö/g,"O").replace(/ç/g,"c").replace(/Ç/g,"C").replace(/\s+/g,"").toLowerCase() || "";

  // Hem giriş yapmış hem de giriş yapmamış kullanıcılar için otomatik email oluşturma
  $: if (name && surname && !isEmailEdited) {
    // Özel karakterleri temizle ve küçük harfe çevir
    const cleanName = trToEn(name).toLowerCase().replace(/\s+/g, '');
    const cleanSurname = trToEn(surname).toLowerCase().replace(/\s+/g, '');
    
    // Çoklu noktaları önle
    email = `${cleanName}.${cleanSurname}@${EMAIL_DOMAIN}`.replace(/\.{2,}/g, '.');
}

  // D. Lokasyon Değişimi
  function handleLocationChange() {
    const loc = locationsList.find(l => l.id == locationId);
    if (loc) {
      addressText = loc.adress || "";
      phoneText = loc.fixedPhone || "";
      faxText = loc.fax || "";
    }
  }

  // --- 4. API ---

  // Strapi verisini düzleştirir (attributes karmaşasını çözer)
  const normalize = (data) => {
    if (!data) return null;
    if (Array.isArray(data)) return data.map(normalize);
    if (data.attributes) return { id: data.id, ...data.attributes, ...normalize(data.attributes) };
    return data;
  };

  // Yardımcı fonksiyon: API'den gelen birim verisini unitsList'te eşleştir
  function findMatchingUnit(apiUnit, unitsList) {
    if (!apiUnit) return null;
    
    // 1. API'den gelen birim adını çıkar
    let unitNameFromApi = '';
    if (typeof apiUnit === 'object') {
        // Strapi relation'ları için farklı property isimlerini dene
        unitNameFromApi = apiUnit.name || apiUnit.title || apiUnit.unitName || apiUnit.birimAdi || '';
        // Eğer normalize edilmiş data ise (data.attributes içinde)
        if (!unitNameFromApi && apiUnit.attributes) {
            unitNameFromApi = apiUnit.attributes.name || apiUnit.attributes.title || '';
        }
        // Eğer data.data.attributes şeklindeyse
        if (!unitNameFromApi && apiUnit.data && apiUnit.data.attributes) {
            unitNameFromApi = apiUnit.data.attributes.name || apiUnit.data.attributes.title || '';
        }
    } else {
        // Direkt string ise
        unitNameFromApi = apiUnit;
    }
    
    if (!unitNameFromApi) {
        return null;
    }
    
    // 2. Büyük/küçük harf ve boşluk farklarını gözardı ederek eşleştir
    const foundUnit = unitsList.find(unit => {
        return unit.toLowerCase().trim() === unitNameFromApi.toLowerCase().trim();
    });
    
    return foundUnit || null; // unitsList'teki tam eşleşen değeri döndür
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
      
      // Tüm ilişkileri çek (populate=*)
      const fullRes = await fetch(`${API_URL}/api/users/${meData.id}?populate=*`, { 
        headers: { Authorization: `Bearer ${auth.token}` } 
      });
      let user = await fullRes.json();
      
      name = user.name || "";
      surname = user.surname || "";
      extension = user.extension || "";
      if(user.email) { email = user.email; isEmailEdited = true; }

      // 1. Unvanı Yerleştir
      if(user.job_title || user.jobTitle) {
         const uJob = user.job_title || user.jobTitle;
         // Unvanı listedeki ID ile eşleştir
         const found = jobTitlesList.find(j => j.id === uJob.id || j.titleTR === uJob.titleTR);
         if(found) selectedTitleId = found.id;
         else {
            selectedTitleId = "other";
            customTitleInput = uJob.titleTR || uJob.title || "";
         }
      }

      // 2. DÜZELTİLMİŞ: Birimi Yerleştir (BİRİM ZORUNLU KİŞİLER İÇİN)
      if(user.unit) {
        // Helper fonksiyonu kullanarak doğru eşleşmeyi bul
        const matchedUnit = findMatchingUnit(user.unit, unitsList);
        if (matchedUnit) {
            // Dropdown'da seçili olması için unitsList'teki TAM değeri ata
            selectedUnitName = matchedUnit;
        } else {
            // Eşleşme bulunamadı - API'den geleni direkt ata
            if (typeof user.unit === 'object') {
                selectedUnitName = user.unit.name || user.unit.title || JSON.stringify(user.unit);
            } else {
                selectedUnitName = user.unit;
            }
        }
      } else {
        selectedUnitName = "";
      }

      // 3. Lokasyonu Yerleştir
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

  // Kullanıcı bilgilerini getir butonu fonksiyonu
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
    isEmailEdited = false; // Çıkış yapınca otomatik email oluşturmayı tekrar aktif et
  }

  function copySignature() {
    const el = document.getElementById('signature-html');
    if (!el) return;
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection();
    sel.removeAllRanges(); sel.addRange(range);
    try { document.execCommand('copy'); copied = true; setTimeout(() => copied = false, 2500); } catch (err) {}
    sel.removeAllRanges();
  }

  onMount(async () => {
    try {
       // Parallel Fetch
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

  const glassCard = "bg-white/10 backdrop-blur-[50px] border border-white/20 rounded-[30px] shadow-2xl overflow-hidden";
  const inputStyle = "w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:bg-black/40 focus:border-cyan-400/50 transition-all text-sm";
  const labelStyle = "text-[11px] font-bold text-cyan-300/80 uppercase tracking-widest mb-1.5 block ml-1";
</script>

<div
	class="min-h-screen w-full bg-[#050505] font-sans text-white flex items-center justify-center p-4 lg:p-8 relative overflow-hidden"
>
	<!-- BACKGROUND -->
	<div class="fixed inset-0 pointer-events-none">
		<div
			class="absolute top-[-10%] left-[-10%] w-[600px] h-[600px] bg-cyan-900/20 rounded-full blur-[120px]"
		></div>
		<div
			class="absolute bottom-[-10%] right-[-10%] w-[600px] h-[600px] bg-blue-900/20 rounded-full blur-[120px]"
		></div>
	</div>

	<!-- IMPROVED HEADER -->
	<div class="absolute top-6 left-0 right-0 px-6 z-50 flex justify-between items-center">
		<div class="flex items-center gap-4">
			<div class="w-14 h-14 rounded-2xl flex items-center justify-center shadow-xl">
				<img
					src="http://localhost:1337/uploads/logo_54f13ecaa1.png"
					alt="Yunus Emre Enstitüsü Logo"
					class="h-10 w-auto object-contain transition-transform hover:scale-105 duration-300"
				/>
			</div>
			<div>
				<h1 class="text-base font-bold text-white">İmza Oluşturucu</h1>
				<p class="text-[11px] text-white/40">Kurumsal Kimlik</p>
			</div>
		</div>

		<!-- IMPROVED USER AREA -->
		<div class="flex items-center gap-4">
			{#if isLoggedIn}
				<!-- User Info & Logout Button -->
				<div class="flex items-center gap-3">
					<div class="text-right hidden md:block">
						<div class="text-sm font-medium text-white">
							{#if name || surname}
								{name} {surname}
							{:else if auth.email}
								{auth.email.split('@')[0]}
							{/if}
						</div>
						<div class="text-[10px] text-white/40">Oturum Açık</div>
					</div>

					<!-- Logout Button with Better UX -->
					<button
						on:click={handleLogout}
						class="group relative flex items-center gap-2 bg-gradient-to-r from-red-500/90 to-red-600/90 hover:from-red-600 hover:to-red-700 text-white px-4 py-2.5 rounded-full text-xs font-bold transition-all duration-300 shadow-lg hover:shadow-xl hover:-translate-y-0.5 border border-red-700/30"
					>
						<svg
							xmlns="http://www.w3.org/2000/svg"
							class="h-4 w-4 group-hover:rotate-90 transition-transform"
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
						<span class="hidden sm:inline">Çıkış Yap</span>
					</button>
				</div>
			{:else}
				<!-- Login Button -->
				<button
					on:click={() => (showLogin = true)}
					class="group relative flex items-center gap-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white px-5 py-2.5 rounded-full text-sm font-bold transition-all duration-300 shadow-lg hover:shadow-xl hover:-translate-y-0.5"
				>
					<svg
						xmlns="http://www.w3.org/2000/svg"
						class="h-4 w-4 group-hover:scale-110 transition-transform"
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
					<span>Giriş Yap</span>
				</button>
			{/if}
		</div>
	</div>

	<!-- CONTENT -->
	<div
		class="{glassCard} w-full max-w-[1200px] grid grid-cols-1 lg:grid-cols-12 relative z-10 min-h-[600px] mt-16"
	>
		<!-- LEFT: FORM -->
		<div
			class="lg:col-span-5 p-8 border-r border-white/10 bg-black/20 flex flex-col justify-center overflow-y-auto max-h-[80vh]"
		>
			<!-- KULLANICI BİLGİLERİMİ GETİR BUTONU -->
			<div class="mb-6 flex justify-between items-center">
				<h2 class="text-lg font-medium text-white flex items-center gap-2">
					<span class="w-1 h-5 bg-cyan-400 rounded-full block"></span>
					Bilgilerini Düzenle
				</h2>
				<button
					on:click={handleGetUserInfo}
					class="bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white px-4 py-2.5 rounded-full text-xs font-bold transition-all duration-300 shadow-lg hover:shadow-xl hover:-translate-y-0.5 flex items-center gap-2"
				>
					{#if isLoading}
						<svg
							class="animate-spin h-4 w-4 text-white"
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
						Yükleniyor...
					{:else}
						<svg
							xmlns="http://www.w3.org/2000/svg"
							class="h-4 w-4"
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
						Bilgilerimi Getir
					{/if}
				</button>
			</div>

			<div class="space-y-4">
				<!-- İSİM -->
				<div class="grid grid-cols-2 gap-3">
					<div>
						<label class={labelStyle}>Ad</label><input
							bind:value={name}
							class="{inputStyle} hover:border-cyan-400/30 transition-all duration-300"
						/>
					</div>
					<div>
						<label class={labelStyle}>Soyad</label><input
							bind:value={surname}
							class="{inputStyle} hover:border-cyan-400/30 transition-all duration-300"
						/>
					</div>
				</div>

				<!-- E-POSTA (AD/SOYAD'IN ALTINA) -->
				<div>
					<label class={labelStyle}>E-Posta</label>
					<input
						bind:value={email}
						on:input={() => (isEmailEdited = true)}
						class="{inputStyle} hover:border-cyan-400/30"
						placeholder="ad.soyad@yee.gov.tr"
					/>
					<div class="text-[10px] text-cyan-300/50 mt-1 ml-1">
						{#if name && surname}
							Otomatik oluşturuldu: {email}
						{:else}
							Ad ve soyad girdiğinizde otomatik oluşturulacaktır
						{/if}
					</div>
				</div>

				<!-- UNVAN SEÇİMİ (ZORUNLU LİSTE) -->
				<div>
					<label class={labelStyle}>Unvan</label>
					<div class="relative">
						<select
							bind:value={selectedTitleId}
							class="{inputStyle} appearance-none cursor-pointer hover:border-cyan-400/30"
						>
							<option value="" disabled selected>Listeden Seçiniz...</option>
							{#each jobTitlesList as job}
								<option value={job.id} class="bg-[#1a1a1a]">
									{job.titleTR}
									{job.titleEN ? `/ ${job.titleEN}` : ''}
								</option>
							{/each}
							<option value="other" class="bg-[#1a1a1a] font-bold text-cyan-400"
								>-- Diğer / Manuel Giriş --</option
							>
						</select>
						<div
							class="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 text-[10px] pointer-events-none"
						>
							▼
						</div>
					</div>
				</div>

				<!-- MANUEL UNVAN GİRİŞİ (SADECE 'DİĞER' İSE) -->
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

				<!-- BİRİM SEÇİMİ (ŞARTA BAĞLI: Belirli Unvanlar veya 'Diğer' ise) -->
				{#if showUnitSelect}
					<div
						transition:fade
						class="p-3 rounded-xl bg-cyan-900/10 border border-cyan-500/20 hover:border-cyan-400/40 transition-all duration-300"
					>
						<label class="{labelStyle} text-cyan-200">Birim Seçimi (Zorunlu)</label>
						<div class="relative">
							<select
								bind:value={selectedUnitName}
								class="{inputStyle} appearance-none cursor-pointer border-cyan-500/40 bg-black/40 hover:border-cyan-400"
							>
								<option value="">Birim Seçiniz...</option>
								{#each unitsList as unit}
									<option value={unit} class="bg-[#1a1a1a]">{unit}</option>
								{/each}
							</select>
							<div
								class="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 text-[10px] pointer-events-none"
							>
								▼
							</div>
						</div>
						{#if selectedUnitName}
							<div class="mt-2 text-[10px] text-cyan-300/70">
								Seçili birim: <span class="font-semibold">{selectedUnitName}</span>
							</div>
						{/if}
					</div>
				{:else if selectedUnitName}
					<!-- Birim zorunlu değil ama API'den birim geldiyse bilgi göster -->
					<div class="p-3 rounded-xl bg-slate-900/10 border border-slate-500/20">
						<div class="text-[11px] text-slate-300/70">
							<span class="font-semibold">API'den gelen birim:</span>
							{selectedUnitName}
							<div class="text-[10px] text-slate-400/50 mt-1">
								(Bu unvan için birim seçimi zorunlu değil)
							</div>
						</div>
					</div>
				{/if}

				<!-- LOKASYON & İLETİŞİM -->
				<div>
					<label class={labelStyle}>Lokasyon</label>
					<div class="relative">
						<select
							bind:value={locationId}
							on:change={handleLocationChange}
							class="{inputStyle} appearance-none cursor-pointer hover:border-cyan-400/30"
						>
							{#each locationsList as l}
								<option value={l.id} class="bg-[#1a1a1a]">{l.title}</option>
							{/each}
						</select>
						<div
							class="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 text-[10px] pointer-events-none"
						>
							▼
						</div>
					</div>
				</div>

				<div class="grid grid-cols-2 gap-3">
					<div>
						<label class={labelStyle}>Telefon</label><input
							bind:value={phoneText}
							class="{inputStyle} hover:border-cyan-400/30"
						/>
					</div>
					<div>
						<label class={labelStyle}>Dahili</label><input
							bind:value={extension}
							class="{inputStyle} hover:border-cyan-400/30"
						/>
					</div>
				</div>
			</div>
		</div>

		<!-- RIGHT: PREVIEW -->
		<div class="lg:col-span-7 bg-[#f8fafc] flex flex-col items-center justify-center p-6 lg:p-12">
			<!-- SIGNATURE BOX -->
			<div
				class="w-full bg-white p-8 rounded-xl shadow-2xl border border-slate-100 hover:shadow-cyan-500/10 transition-all duration-500"
			>
				<div id="signature-html">
					<table
						cellpadding="0"
						cellspacing="0"
						border="0"
						style="font-family: Arial, Helvetica, sans-serif; color: #333333; line-height: 1.2; width: 100%; border-collapse: collapse;"
					>
						<tbody>
							<tr>
								<!-- LOGO -->
								<td
									valign="top"
									style="padding-right: 20px; width: 130px; border-right: 2px solid #0891b2;"
								>
									<a href="https://yee.org.tr" target="_blank"
										><img
											src="data:image/png;base64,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/GMzLdsAAEIgaVRYdFhNTDpjb20uYWRvYmUueG1wAAAAAAA8P3hwYWNrZXQgYmVnaW49Iu+7vyIgaWQ9Ilc1TTBNcENlaGlIenJlU3pOVGN6a2M5ZCI/Pgo8eDp4bXBtZXRhIHhtbG5zOng9ImFkb2JlOm5zOm1ldGEvIiB4OnhtcHRrPSJBZG9iZSBYTVAgQ29yZSA1LjYtYzEzOCA3OS4xNTk4MjQsIDIwMTYvMDkvMTQtMDE6MDk6MDEgICAgICAgICI+CiAgIDxyZGY6UkRGIHhtbG5zOnJkZj0iaHR0cDovL3d3dy53My5vcmcvMTk5OS8wMi8yMi1yZGYtc3ludGF4LW5zIyI+CiAgICAgIDxyZGY6RGVzY3JpcHRpb24gcmRmOmFib3V0PSIiCiAgICAgICAgICAgIHhtbG5zOnhtcD0iaHR0cDovL25zLmFkb2JlLmNvbS94YXAvMS4wLyIKICAgICAgICAgICAgeG1sbnM6cGhvdG9zaG9wPSJodHRwOi8vbnMuYWRvYmUuY29tL3Bob3Rvc2hvcC8xLjAvIgogICAgICAgICAgICB4bWxuczpkYz0iaHR0cDovL3B1cmwub3JnL2RjL2VsZW1lbnRzLzEuMS8iCiAgICAgICAgICAgIHhtbG5zOnhtcE1NPSJodHRwOi8vbnMuYWRvYmUuY29tL3hhcC8xLjAvbW0vIgogICAgICAgICAgICB4bWxuczpzdEV2dD0iaHR0cDovL25zLmFkb2JlLmNvbS94YXAvMS4wL3NUeXBlL1Jlc291cmNlRXZlbnQjIgogICAgICAgICAgICB4bWxuczpzdFJlZj0iaHR0cDovL25zLmFkb2JlLmNvbS94YXAvMS4wL3NUeXBlL1Jlc291cmNlUmVmIyIKICAgICAgICAgICAgeG1sbnM6dGlmZj0iaHR0cDovL25zLmFkb2JlLmNvbS90aWZmLzEuMC8iCiAgICAgICAgICAgIHhtbG5zOmV4aWY9Imh0dHA6Ly9ucy5hZG9iZS5jb20vZXhpZi8xLjAvIj4KICAgICAgICAgPHhtcDpDcmVhdG9yVG9vbD5BZG9iZSBQaG90b3Nob3AgQ0MgMjAxNyAoV2luZG93cyk8L3htcDpDcmVhdG9yVG9vbD4KICAgICAgICAgPHhtcDpDcmVhdGVEYXRlPjIwMTctMDQtMDRUMTY6MjQ6MTkrMDM6MDA8L3htcDpDcmVhdGVEYXRlPgogICAgICAgICA8eG1wOk1ldGFkYXRhRGF0ZT4yMDE3LTA0LTEzVDE2OjA2OjE0KzAzOjAwPC94bXA6TWV0YWRhdGFEYXRlPgogICAgICAgICA8eG1wOk1vZGlmeURhdGU+MjAxNy0wNC0xM1QxNjowNjoxNCswMzowMDwveG1wOk1vZGlmeURhdGU+CiAgICAgICAgIDxwaG90b3Nob3A6Q29sb3JNb2RlPjM8L3Bob3Rvc2hvcDpDb2xvck1vZGU+CiAgICAgICAgIDxwaG90b3Nob3A6SUNDUHJvZmlsZT5zUkdCIElFQzYxOTY2LTIuMTwvcGhvdG9zaG9wOklDQ1Byb2ZpbGU+CiAgICAgICAgIDxwaG90b3Nob3A6RG9jdW1lbnRBbmNlc3RvcnM+CiAgICAgICAgICAgIDxyZGY6QmFnPgogICAgICAgICAgICAgICA8cmRmOmxpPnhtcC5kaWQ6OERGQkJGNkMxOUVFMTFFNzk3QThFN0QyQzlGNTkwQUU8L3JkZjpsaT4KICAgICAgICAgICAgPC9yZGY6QmFnPgogICAgICAgICA8L3Bob3Rvc2hvcDpEb2N1bWVudEFuY2VzdG9ycz4KICAgICAgICAgPGRjOmZvcm1hdD5pbWFnZS9wbmc8L2RjOmZvcm1hdD4KICAgICAgICAgPHhtcE1NOkluc3RhbmNlSUQ+eG1wLmlpZDplNmY0ZmI0Yy1kYTdjLWRiNDMtYjQ1ZS01ZTMxN2U1NGNjYmE8L3htcE1NOkluc3RhbmNlSUQ+CiAgICAgICAgIDx4bXBNTTpEb2N1bWVudElEPmFkb2JlOmRvY2lkOnBob3Rvc2hvcDpkZThiZGI2MC0yMDQ5LTExZTctYTk4NS05MTI4YjQ3ZWM0MzY8L3htcE1NOkRvY3VtZW50SUQ+CiAgICAgICAgIDx4bXBNTTpPcmlnaW5hbERvY3VtZW50SUQ+eG1wLmRpZDpiZWVkYjRmNS03N2JkLTYxNDktYTcxYi1iYjMwZjAyMDhjNGE8L3htcE1NOk9yaWdpbmFsRG9jdW1lbnRJRD4KICAgICAgICAgPHhtcE1NOkhpc3Rvcnk+CiAgICAgICAgICAgIDxyZGY6U2VxPgogICAgICAgICAgICAgICA8cmRmOmxpIHJkZjpwYXJzZVR5cGU9IlJlc291cmNlIj4KICAgICAgICAgICAgICAgICAgPHN0RXZ0OmFjdGlvbj5jcmVhdGVkPC9zdEV2dDphY3Rpb24+CiAgICAgICAgICAgICAgICAgIDxzdEV2dDppbnN0YW5jZUlEPnhtcC5paWQ6YmVlZGI0ZjUtNzdiZC02MTQ5LWE3MWItYmIzMGYwMjA4YzRhPC9zdEV2dDppbnN0YW5jZUlEPgogICAgICAgICAgICAgICAgICA8c3RFdnQ6d2hlbj4yMDE3LTA0LTA0VDE2OjI0OjE5KzAzOjAwPC9zdEV2dDp3aGVuPgogICAgICAgICAgICAgICAgICA8c3RFdnQ6c29mdHdhcmVBZ2VudD5BZG9iZSBQaG90b3Nob3AgQ0MgMjAxNyAoV2luZG93cyk8L3N0RXZ0OnNvZnR3YXJlQWdlbnQ+CiAgICAgICAgICAgICAgIDwvcmRmOmxpPgogICAgICAgICAgICAgICA8cmRmOmxpIHJkZjpwYXJzZVR5cGU9IlJlc291cmNlIj4KICAgICAgICAgICAgICAgICAgPHN0RXZ0OmFjdGlvbj5zYXZlZDwvc3RFdnQ6YWN0aW9uPgogICAgICAgICAgICAgICAgICA8c3RFdnQ6aW5zdGFuY2VJRD54bXAuaWlkOjRiZDNhODJhLWE1NmItZDM0OC1hNDk1LTM4ZmYxYTFhN2E5ODwvc3RFdnQ6aW5zdGFuY2VJRD4KICAgICAgICAgICAgICAgICAgPHN0RXZ0OndoZW4+MjAxNy0wNC0wNVQwODo1NTo0NyswMzowMDwvc3RFdnQ6d2hlbj4KICAgICAgICAgICAgICAgICAgPHN0RXZ0OnNvZnR3YXJlQWdlbnQ+QWRvYmUgUGhvdG9zaG9wIENDIDIwMTcgKFdpbmRvd3MpPC9zdEV2dDpzb2Z0d2FyZUFnZW50PgogICAgICAgICAgICAgICAgICA8c3RFdnQ6Y2hhbmdlZD4vPC9zdEV2dDpjaGFuZ2VkPgogICAgICAgICAgICAgICA8L3JkZjpsaT4KICAgICAgICAgICAgICAgPHJkZjpsaSByZGY6cGFyc2VUeXBlPSJSZXNvdXJjZSI+CiAgICAgICAgICAgICAgICAgIDxzdEV2dDphY3Rpb24+c2F2ZWQ8L3N0RXZ0OmFjdGlvbj4KICAgICAgICAgICAgICAgICAgPHN0RXZ0Omluc3RhbmNlSUQ+eG1wLmlpZDo4MmJlMDIyMy00OTk2LWVkNGQtOTE1YS05NGY0NThhNWRlMWE8L3N0RXZ0Omluc3RhbmNlSUQ+CiAgICAgICAgICAgICAgICAgIDxzdEV2dDp3aGVuPjIwMTctMDQtMTNUMTY6MDY6MTQrMDM6MDA8L3N0RXZ0OndoZW4+CiAgICAgICAgICAgICAgICAgIDxzdEV2dDpzb2Z0d2FyZUFnZW50PkFkb2JlIFBob3Rvc2hvcCBDQyAyMDE3IChXaW5kb3dzKTwvc3RFdnQ6c29mdHdhcmVBZ2VudD4KICAgICAgICAgICAgICAgICAgPHN0RXZ0OmNoYW5nZWQ+Lzwvc3RFdnQ6Y2hhbmdlZD4KICAgICAgICAgICAgICAgPC9yZGY6bGk+CiAgICAgICAgICAgICAgIDxyZGY6bGkgcmRmOnBhcnNlVHlwZT0iUmVzb3VyY2UiPgogICAgICAgICAgICAgICAgICA8c3RFdnQ6YWN0aW9uPmNvbnZlcnRlZDwvc3RFdnQ6YWN0aW9uPgogICAgICAgICAgICAgICAgICA8c3RFdnQ6cGFyYW1ldGVycz5mcm9tIGFwcGxpY2F0aW9uL3ZuZC5hZG9iZS5waG90b3Nob3AgdG8gaW1hZ2UvcG5nPC9zdEV2dDpwYXJhbWV0ZXJzPgogICAgICAgICAgICAgICA8L3JkZjpsaT4KICAgICAgICAgICAgICAgPHJkZjpsaSByZGY6cGFyc2VUeXBlPSJSZXNvdXJjZSI+CiAgICAgICAgICAgICAgICAgIDxzdEV2dDphY3Rpb24+ZGVyaXZlZDwvc3RFdnQ6YWN0aW9uPgogICAgICAgICAgICAgICAgICA8c3RFdnQ6cGFyYW1ldGVycz5jb252ZXJ0ZWQgZnJvbSBhcHBsaWNhdGlvbi92bmQuYWRvYmUucGhvdG9zaG9wIHRvIGltYWdlL3BuZzwvc3RFdnQ6cGFyYW1ldGVycz4KICAgICAgICAgICAgICAgPC9yZGY6bGk+CiAgICAgICAgICAgICAgIDxyZGY6bGkgcmRmOnBhcnNlVHlwZT0iUmVzb3VyY2UiPgogICAgICAgICAgICAgICAgICA8c3RFdnQ6YWN0aW9uPnNhdmVkPC9zdEV2dDphY3Rpb24+CiAgICAgICAgICAgICAgICAgIDxzdEV2dDppbnN0YW5jZUlEPnhtcC5paWQ6ZTZmNGZiNGMtZGE3Yy1kYjQzLWI0NWUtNWUzMTdlNTRjY2JhPC9zdEV2dDppbnN0YW5jZUlEPgogICAgICAgICAgICAgICAgICA8c3RFdnQ6d2hlbj4yMDE3LTA0LTEzVDE2OjA2OjE0KzAzOjAwPC9zdEV2dDp3aGVuPgogICAgICAgICAgICAgICAgICA8c3RFdnQ6c29mdHdhcmVBZ2VudD5BZG9iZSBQaG90b3Nob3AgQ0MgMjAxNyAoV2luZG93cyk8L3N0RXZ0OnNvZnR3YXJlQWdlbnQ+CiAgICAgICAgICAgICAgICAgIDxzdEV2dDpjaGFuZ2VkPi88L3N0RXZ0OmNoYW5nZWQ+CiAgICAgICAgICAgICAgIDwvcmRmOmxpPgogICAgICAgICAgICA8L3JkZjpTZXE+CiAgICAgICAgIDwveG1wTU06SGlzdG9yeT4KICAgICAgICAgPHhtcE1NOkRlcml2ZWRGcm9tIHJkZjpwYXJzZVR5cGU9IlJlc291cmNlIj4KICAgICAgICAgICAgPHN0UmVmOmluc3RhbmNlSUQ+eG1wLmlpZDo4MmJlMDIyMy00OTk2LWVkNGQtOTE1YS05NGY0NThhNWRlMWE8L3N0UmVmOmluc3RhbmNlSUQ+CiAgICAgICAgICAgIDxzdFJlZjpkb2N1bWVudElEPmFkb2JlOmRvY2lkOnBob3Rvc2hvcDo2NDQxNjEzZS0xZjcxLTExZTctOTYyMy1hMGJkNGMxZmY1MjQ8L3N0UmVmOmRvY3VtZW50SUQ+CiAgICAgICAgICAgIDxzdFJlZjpvcmlnaW5hbERvY3VtZW50SUQ+eG1wLmRpZDpiZWVkYjRmNS03N2JkLTYxNDktYTcxYi1iYjMwZjAyMDhjNGE8L3N0UmVmOm9yaWdpbmFsRG9jdW1lbnRJRD4KICAgICAgICAgPC94bXBNTTpEZXJpdmVkRnJvbT4KICAgICAgICAgPHRpZmY6T3JpZW50YXRpb24+MTwvdGlmZjpPcmllbnRhdGlvbj4KICAgICAgICAgPHRpZmY6WFJlc29sdXRpb24+NzIwMDAwLzEwMDAwPC90aWZmOlhSZXNvbHV0aW9uPgogICAgICAgICA8dGlmZjpZUmVzb2x1dGlvbj43MjAwMDAvMTAwMDA8L3RpZmY6WVJlc29sdXRpb24+CiAgICAgICAgIDx0aWZmOlJlc29sdXRpb25Vbml0PjI8L3RpZmY6UmVzb2x1dGlvblVuaXQ+CiAgICAgICAgIDxleGlmOkNvbG9yU3BhY2U+MTwvZXhpZjpDb2xvclNwYWNlPgogICAgICAgICA8ZXhpZjpQaXhlbFhEaW1lbnNpb24+MTI4PC9leGlmOlBpeGVsWERpbWVuc2lvbj4KICAgICAgICAgPGV4aWY6UGl4ZWxZRGltZW5zaW9uPjE4NDwvZXhpZjpQaXhlbFlEaW1lbnNpb24+CiAgICAgIDwvcmRmOkRlc2NyaXB0aW9uPgogICA8L3JkZjpSREY+CjwveDp4bXBtZXRhPgogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAKICAgICAgICAgICAgICAgICAgICAgICAgICAgIAo8P3hwYWNrZXQgZW5kPSJ3Ij8+kx7BWwAAACBjSFJNAAB6JQAAgIMAAPn/AACA6QAAdTAAAOpgAAA6mAAAF2+SX8VGAAASEklEQVR42uydeZQdRRXGfzOZyUoWyL4SQxIS9k0WCYIJGhcMimyCGqJsAQRBRVaBw+JBFEU2CUGS4IbgAYxRUEDkSIAAJlEMRJOYiYZACASzkIFJ5vlH3T7vvpruft1vmemZud85c2amu7p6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"
											width="115"
											style="display: block; border: 0;"
											alt="YEE Logo"
										/></a
									>
								</td>

								<!-- TEXT INFO -->
								<td valign="top" style="padding-left: 20px;">
									<!-- NAME -->
									<div
										style="font-size: 16px; font-weight: 700; color: #164e63; margin-bottom: 5px;"
									>
										{#if name || surname}
											{name || ''} <span style="text-transform: uppercase;">{surname || ''}</span>
										{:else}
											<span style="color: #94a3b8; font-style: italic;">Ad Soyad</span>
										{/if}
									</div>

									<!-- JOB TITLE -->
									{#if displayTitle}
										<div
											style="font-size: 14px; color: #64748b; font-weight: 500; font-style: italic; margin-bottom: 5px;"
										>
											{displayTitle}
										</div>
									{:else}
										<div
											style="font-size: 14px; color: #cbd5e1; font-weight: 500; font-style: italic; margin-bottom: 5px;"
										>
											Unvan
										</div>
									{/if}

									<!-- UNIT (Only if needed) -->
									{#if showUnitSelect && selectedUnitName}
										<div
											style="font-size: 13px; color: #0891b2; font-weight: 600; margin-bottom: 10px;"
										>
											{selectedUnitName}
										</div>
									{:else if selectedUnitName && !showUnitSelect}
										<!-- Birim zorunlu değil ama API'den geldiyse göster -->
										<div
											style="font-size: 13px; color: #64748b; font-weight: 500; margin-bottom: 10px;"
										>
											{selectedUnitName}
										</div>
									{:else if showUnitSelect}
										<div
											style="font-size: 13px; color: #cbd5e1; font-weight: 600; margin-bottom: 10px;"
										>
											Birim
										</div>
									{:else}
										<!-- If no unit, just a small spacer -->
										<div style="height: 5px;"></div>
									{/if}

									<!-- ADDRESS with MAP ICON -->
									<div
										style="font-size: 12px; color: #334155; line-height: 1.5; margin-bottom: 8px;"
									>
										{#if addressText}
											<div style="margin-bottom: 2px; display: flex; align-items: flex-start;">
												<div style="flex: 1;">
													<span style="color: #0891b2; font-weight: 700;">Adres:</span>
													{@html addressText.replace(/\n/g, '<br/>')}
												</div>
												<a
													href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressText)}`}
													target="_blank"
													style="margin-left: 8px; display: inline-flex; align-items: center; text-decoration: none;"
													title="Haritada göster"
												>
													<img
														src="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNCIgaGVpZ2h0PSIxNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9IiMwODkxQjIiIHN0cm9rZS13aWR0aD0iMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cGF0aCBkPSJNMjEgMTBjMCA3LTkgMTMtOSAxM3MtOS02LTktMTNhOSA5IDAgMCAxIDE4IDAiPjwvcGF0aD48Y2lyY2xlIGN4PSIxMiIgY3k9IjEwIiByPSIzIj48L2NpcmNsZT48L3N2Zz4="
														width="14"
														height="14"
														alt="Harita"
														style="border:0; display:block;"
													/>
												</a>
											</div>
										{:else}
											<div style="margin-bottom: 2px;">
												<span style="color: #0891b2; font-weight: 700;">Adres:</span>
												<span style="color: #cbd5e1;">Lokasyon seçiniz</span>
											</div>
										{/if}
									</div>

									<!-- CONTACT -->
									<div
										style="font-size: 12px; color: #334155; line-height: 1.5; border-top: 1px solid #e2e8f0; padding-top: 8px;"
									>
										<div style="margin-bottom: 4px;">
											<span style="color: #0891b2; font-weight: 700;">Tel:</span>
											{#if phoneText}
												{phoneText}
												{#if extension}
													/ {extension}{/if}
											{:else}
												<span style="color: #cbd5e1;">Telefon</span>
											{/if}
											{#if faxText}
												&nbsp;&nbsp;<span style="color: #cbd5e1;">|</span>&nbsp;&nbsp;
												<span style="color: #0891b2; font-weight: 700;">Faks:</span>
												{faxText}
											{/if}
										</div>

										<div style="margin-bottom: 10px;">
											<span style="color: #0891b2; font-weight: 700;">Web:</span>
											<a href={`https://${SOCIAL.web}`} style="color:#06b6d4; text-decoration:none;"
												>{SOCIAL.web}</a
											>
											&nbsp;&nbsp;<span style="color: #cbd5e1;">|</span>&nbsp;&nbsp;
											<span style="color: #0891b2; font-weight: 700;">E-Posta:</span>
											{#if email}
												<a href="mailto:{email}" style="color:#06b6d4; text-decoration:none;"
													>{email}</a
												>
											{:else}
												<span style="color: #cbd5e1;">ad.soyad@yee.gov.tr</span>
											{/if}
										</div>

										<!-- PROFESYONEL SOSYAL İKONLAR -->
										<div
											class="social-icons-container"
											style="display: flex; gap: 8px; margin-top: 12px;"
										>
											<!-- Facebook -->
											<a
												href={SOCIAL.facebook}
												target="_blank"
												style="text-decoration: none; display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 6px; background: linear-gradient(145deg, #f0f9ff, #e0f2fe); border: 1px solid #bae6fd; box-shadow: 0 2px 4px rgba(8, 145, 178, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.8); transition: all 0.3s ease; position: relative; overflow: hidden;"
											>
												<img
													src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAACoSURBVHgB7ZZBCsIwEEWz6t7X6Q29Qe9RchOSEp1JSSGFgYCxRjMzm5L/6nVd17Zt6ziOc57n1Xv/Ce/9OgzD6r1/1bp+CjYFbIrYDwAbBC7Lsk7TdAI8A9DOdQUAj+O4A54CANiUlwC4rivAKQD3Sx38kvZnkvfHAFi8VEINYAXwAGYBrAJYBbAKYBVgVQGsAqwqgFUFWLUIsKoAVhXAqgJYVQCrCmBVAawqgFWLwB8//j8Ca8as0JJnJAAAAABJRU5ErkJggg=="
													width="14"
													height="14"
													alt="Facebook"
													style="border:0; display:block;"
												/>
											</a>

											<!-- Twitter -->
											<a
												href={SOCIAL.twitter}
												target="_blank"
												style="text-decoration: none; display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 6px; background: linear-gradient(145deg, #f0f9ff, #e0f2fe); border: 1px solid #bae6fd; box-shadow: 0 2px 4px rgba(8, 145, 178, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.8); transition: all 0.3s ease; position: relative; overflow: hidden;"
											>
												<img
													src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAD9SURBVHgB7ZZhDoIwEIZb9z7WPcDuAXYPsHsI7iG4h+AegnsI7iG4h8AeAp8zNG8gEEJe0/6QDglJv292ZqGUGqKu6yzLspqmabMsy7osy+o8z8u2beu+7/t13/f1OI5L3/fLtm1X0zTdPM8dy7Kc67peADgCUGIAQDQAd8ABnAADvCvqbwH0jfmZq6wO2AI7wAHnwjrgAOx5v6nqTQD0zT0AersGQO8aAL1rAPSuAeh9CEDvJwB6PwHQ+xGA3o8A9H4EoPcjAL0fAei9B6D3HkBvrwD09gpAb68A9PYKQG+vAPT2CkBvrwD09gpAb68A9PYM0LZXAL3/BKD31wB6/wxA72cAev8PgN5fB9D7qwB6fw1A768C6P1VgPH/EUDvJwC9nwH0fgTQ+xlA70cAvZ8B9H4E0PsZQO9HgO3/CqCtdwC09Q6Att4B0NY7ANp6B0Bb7wBo6x0Abb0DoK13ALT1DoC2HgHkfBQg5yMAnP8IgPM/AeD8R/oA+26p1r3ZgB0AAAAASUVORK5CYII="
													width="14"
													height="14"
													alt="Twitter/X"
													style="border:0; display:block;"
												/>
											</a>

											<!-- Instagram -->
											<a
												href={SOCIAL.instagram}
												target="_blank"
												style="text-decoration: none; display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 6px; background: linear-gradient(145deg, #f0f9ff, #e0f2fe); border: 1px solid #bae6fd; box-shadow: 0 2px 4px rgba(8, 145, 178, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.8); transition: all 0.3s ease; position: relative; overflow: hidden;"
											>
												<img
													src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAGkSURBVEhL7ZVLDoIwFEWw7oFuQDeAG8AN4AZwA7oB3QBuADeAG4ANwAYqf6Qh8kihtC86kTfnJbT0ce+8QqGUUv2E9x7GcQzjXpZlKfM8yzzPZZqm6rIsdZv6NE3hvu91HMeqUuogwD0APdAAjVgDVMALeAB34AbcVvVvAPbG9Gq1xQ44A2egFVugBc6sN3t7Y73Z2xvrzd7eWG/29sZ6s7c31ps9O8MZ6LQSOBId8FQKdEAL3IBnBHgBL8CxvmPdyVwC4Jt7AHtz+wHg7G4/AJy9AnD2CsDZKwBnr4DOUAE4cwXgzBWA9mhP+7SXs9K+9nVW2te+zkr72tdZaV/7Oivta19npX3t66wBIG+uAPQmBeCNFeD6w7YBEBdWgOuvAJw1B8BZUwCcNQXAWVMA7N8EwP7fANi/CYD9UwDs/w2A/ccAOH8MgPNHAJw/BsD5YwCcPwbA+WMA2/8NQFtHAWjrKABtHQWgraMAtHUUgLaOAtDWUQDaOgpAW0cBaOsoAG0dBaCtowA5HwXI+QgA54sBOL8FgPkP+QDQh9iQHVSxowAAAABJRU5ErkJggg=="
													width="14"
													height="14"
													alt="Instagram"
													style="border:0; display:block;"
												/>
											</a>

											<!-- YouTube -->
											<a
												href={SOCIAL.youtube}
												target="_blank"
												style="text-decoration: none; display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 6px; background: linear-gradient(145deg, #f0f9ff, #e0f2fe); border: 1px solid #bae6fd; box-shadow: 0 2px 4px rgba(8, 145, 178, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.8); transition: all 0.3s ease; position: relative; overflow: hidden;"
											>
												<img
													src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAD+SURBVEhL7ZRRCsMgEEVN1L3vqHsI3UPoHkL3ENxDSNdpIF1nD6F7CD5naN5AIIQk1qYfGIKBOM58ZjJjWvfxOI7TcRzTPM/zvu+r1rqu67wsS3vP88wL8B7gBuAlHJiBTdPUbdt+AHsC0M51BQDDMLyAowCADTkFgK7rXoBDAO6XOtiL9hny/hIAi1tKqAGsAB7ALIBVAKsAPgG0QK0f3tXsWwUY3b/2ER2AbbEWwDC8AFzLBDB6gGcBuEZdALw1oFMDmDd4UMkKIEAGxRbkCECNlywAYyboH+Cs9D/kG4AHy+SuZ1s16AMgVQOmH0OjXQAAAABJRU5ErkJggg=="
													width="14"
													height="14"
													alt="YouTube"
													style="border:0; display:block;"
												/>
											</a>
										</div>
									</div>
								</td>
							</tr>
						</tbody>
					</table>
				</div>
			</div>

			<div class="mt-8 w-full max-w-sm">
				<button
					on:click={copySignature}
					class="w-full py-4 bg-gradient-to-r from-slate-900 to-black hover:from-slate-800 hover:to-slate-900 text-white font-bold rounded-xl shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 flex items-center justify-center gap-3 group"
				>
					{#if copied}
						<span class="text-green-400 font-bold">✓ KOPYALANDI!</span>
					{:else}
						<svg
							xmlns="http://www.w3.org/2000/svg"
							class="h-5 w-5 group-hover:rotate-12 transition-transform"
							fill="none"
							viewBox="0 0 24 24"
							stroke="currentColor"
						>
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
							/>
						</svg>
						<span class="group-hover:scale-105 transition-transform">İMZAYI KOPYALA</span>
					{/if}
				</button>
			</div>
		</div>
	</div>

	<!-- LOGIN MODAL -->
	{#if showLogin}
		<div
			transition:fade
			class="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-6"
		>
			<div
				class="bg-[#121212] border border-white/10 p-10 rounded-[32px] w-full max-w-[400px] relative animate-fade-in"
			>
				<button
					on:click={() => (showLogin = false)}
					class="absolute top-6 right-6 text-white/20 hover:text-white transition-colors">✕</button
				>
				<h3 class="text-2xl font-bold text-white text-center mb-2">Giriş Yap</h3>
				<p class="text-white/50 text-sm text-center mb-8">
					Bilgilerinizi otomatik getirmek için giriş yapın
				</p>
				<div class="space-y-4 mt-8">
					<input
						type="text"
						bind:value={auth.email}
						class="{inputStyle} bg-black/50 hover:bg-black/70"
						placeholder="Kullanıcı Adı"
					/>
					<input
						type="password"
						bind:value={auth.password}
						class="{inputStyle} bg-black/50 hover:bg-black/70"
						placeholder="Şifre"
					/>
				</div>
				<button
					on:click={handleLogin}
					disabled={isLoading}
					class="w-full mt-8 py-3.5 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold rounded-xl transition-all duration-300 shadow-lg hover:shadow-xl hover:-translate-y-0.5"
				>
					{isLoading ? 'GİRİŞ YAPILIYOR...' : 'GİRİŞ YAP'}
				</button>
			</div>
		</div>
	{/if}
</div>

<style>
  /* 3D Animations and Effects */
  @keyframes fade-in {
    from { opacity: 0; transform: translateY(-10px); }
    to { opacity: 1; transform: translateY(0); }
  }

   .social-icons-container img {
    display: inline-block !important;
    border: 0 !important;
    text-decoration: none !important;
    -ms-interpolation-mode: bicubic; /* IE için */
  }
  
  /* Outlook için boşluk düzeltmesi */
  table td {
    mso-table-lspace: 0pt;
    mso-table-rspace: 0pt;
  }
  
  /* Mobile uyumluluk */
  @media only screen and (max-width: 480px) {
    .social-icons-container a {
      display: inline-block !important;
      margin: 0 3px !important;
    }
  }
  .animate-fade-in {
    animation: fade-in 0.3s ease-out;
  }

  /* Professional 3D Social Icons Hover Effect */
  .social-icons-container a {
    position: relative;
    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    transform-style: preserve-3d;
  }

  .social-icons-container a::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    border-radius: 6px;
    background: linear-gradient(145deg, rgba(255, 255, 255, 0.9), rgba(255, 255, 255, 0.7));
    opacity: 0;
    transition: opacity 0.3s ease;
  }

  .social-icons-container a:hover {
    transform: translateY(-3px) scale(1.05);
    box-shadow: 0 6px 12px rgba(8, 145, 178, 0.25), 
                0 2px 4px rgba(8, 145, 178, 0.1),
                inset 0 1px 0 rgba(255, 255, 255, 0.9) !important;
    border-color: #22d3ee !important;
  }

  .social-icons-container a:active {
    transform: translateY(-1px) scale(1.02);
    box-shadow: 0 2px 4px rgba(8, 145, 178, 0.2),
                inset 0 1px 0 rgba(255, 255, 255, 0.8) !important;
  }

  .social-icons-container a:hover::before {
    opacity: 1;
  }

  .social-icons-container a:hover div:first-child svg path {
    fill: #06b6d4;
  }

  /* Map Icon 3D Effect */
  a[title="Haritada göster"] {
    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  }

  a[title="Haritada göster"]:hover {
    transform: scale(1.2) rotate(5deg);
    filter: drop-shadow(0 3px 8px rgba(8, 145, 178, 0.5));
  }

  /* Form Input Glow Effect */
  input:focus, select:focus {
    box-shadow: 0 0 0 3px rgba(8, 145, 178, 0.2) !important;
  }

  /* Button 3D Effects */
  button {
    transform-style: preserve-3d;
    position: relative;
  }

  button:hover {
    transform: translateY(-2px);
  }

  /* Glassmorphism Enhancement */
  .glass-card {
    backdrop-filter: blur(50px);
    -webkit-backdrop-filter: blur(50px);
  }

  /* Subtle pulse animation for logo */
  @keyframes subtle-pulse {
    0%, 100% { transform: scale(1); }
    50% { transform: scale(1.05); }
  }

  .animate-pulse {
    animation: subtle-pulse 3s ease-in-out infinite;
  }
</style>
