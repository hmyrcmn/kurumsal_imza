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
	flickr:"https://www.flickr.com/photos/yeeorgtr/albums/"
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
        // Eşleşme bulunamadı - API'den geleni direkt ata ve unitsList'e ekle
        let unitNameFromApi = '';
        if (typeof user.unit === 'object') {
            unitNameFromApi = user.unit.name || user.unit.title || JSON.stringify(user.unit);
        } else {
            unitNameFromApi = user.unit;
        }
        // unitsList'te yoksa ekle
        if (!unitsList.includes(unitNameFromApi)) {
            unitsList.push(unitNameFromApi);
        }
        selectedUnitName = unitNameFromApi;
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
					src="https://www.yee.org.tr/Signature/img/imza_01_yeni.png"
					alt="Yunus Emre Enstitüsü Logo"
					style="padding-left: 5px;"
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
			<div class="w-full bg-white p-8 rounded-xl shadow-2xl border border-slate-100">
				<!-- İMZA ÖNİZLEME -->
				<div id="signature-html">
					<table
						cellpadding="0"
						cellspacing="0"
						border="0"
						style="font-family: Arial, Helvetica, sans-serif; font-size: 14px; color: #333333; line-height: 1.4; width: 100%; border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt;"
					>
						<tbody>
							<tr>
								<!-- SOL: LOGO -->
								<td
									valign="top"
									style="padding-right: 20px; width: 130px; border-right: 2px solid #0891b2;"
								>
									<a
										href="https://yee.org.tr"
										target="_blank"
										style="text-decoration: none; display: block;"
									>
										<img
											src="https://www.yee.org.tr/Signature/img/imza_01_yeni.png"
											width="115"
											height="auto"
											style="display: block; border: 0; width: 115px; height: auto;"
											alt="YEE Logo"
										/>
									</a>
								</td>

								<!-- SAĞ: BİLGİLER -->
								<td valign="top" style="padding-left: 20px;">
									<!-- İSİM -->
									<div
										style="font-family: Arial, sans-serif; font-size: 18px; font-weight: bold; color: #164e63; margin: 0; padding-bottom: 4px;"
									>
										{#if name || surname}
											{name} <span style="text-transform: uppercase;">{surname}</span>
										{:else}
											Ad SOYAD
										{/if}
									</div>

									<!-- UNVAN -->
									<div
										style="font-family: Arial, sans-serif; font-size: 14px; color: #64748b; font-weight: normal; font-style: italic; margin: 0; padding-bottom: 6px;"
									>
										{displayTitle || 'Unvan'}
									</div>

									<!-- BİRİM (Varsa) -->
									{#if selectedUnitName}
										<div
											style="font-family: Arial, sans-serif; font-size: 13px; color: #0891b2; font-weight: bold; margin: 0; padding-bottom: 12px;"
										>
											{selectedUnitName}
										</div>
									{:else}
										<div style="height: 12px; font-size: 1px; line-height: 1px;">&nbsp;</div>
									{/if}
									<!-- ÇİZGİ -->
									<div
										style="border-top: 1px solid #e2e8f0; height: 8px; font-size: 1px; line-height: 1px;"
									>
										&nbsp;
									</div>


									<!-- ADRES (HATA DÜZELTİLDİ: tbody eklendi) -->
									<table
										cellpadding="0"
										cellspacing="0"
										border="0"
										width="100%"
										style="margin-bottom: 8px;"
									>
										<tbody>
											<tr>
												<td
													valign="top"
													style="font-family: Arial, sans-serif; font-size: 12px; color: #334155;"
												>
													<span style="color: #0891b2; font-weight: bold;">Adres:</span>
													{@html addressText
														? addressText.replace(/\n/g, '<br/>')
														: 'Lokasyon seçiniz'}

													{#if addressText}
														&nbsp;
														<a
															href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressText)}`}
															target="_blank"
															style="text-decoration: none; border: none; display: inline-block;"
														>
															<img
																src="https://cdn-icons-png.flaticon.com/512/684/684908.png"
																width="12"
																height="12"
																alt="Harita"
																style="vertical-align: middle; border: 0;"
															/>
														</a>
													{/if}
												</td>
											</tr>
										</tbody>
									</table>

									
									<!-- İLETİŞİM BİLGİLERİ -->
									<div
										style="font-family: Arial, sans-serif; font-size: 12px; color: #334155; line-height: 1.6; margin-bottom: 12px;"
									>
										<span style="color: #0891b2; font-weight: bold;">Tel:</span>
										{phoneText || 'Telefon'}
										{#if extension}
											/ {extension}
										{/if}

										{#if faxText}
											&nbsp;<span style="color: #cbd5e1;">|</span>&nbsp;
											<span style="color: #0891b2; font-weight: bold;">Faks:</span>
											{faxText}
										{/if}
										<br />

										<span style="color: #0891b2; font-weight: bold;">Web:</span>
										<a href={`https://${SOCIAL.web}`} style="color:#06b6d4; text-decoration:none;"
											>{SOCIAL.web}</a
										>
										&nbsp;<span style="color: #cbd5e1;">|</span>&nbsp;
										<span style="color: #0891b2; font-weight: bold;">E-Posta:</span>
										<a href="mailto:{email}" style="color:#06b6d4; text-decoration:none;"
											>{email || 'email@yee.gov.tr'}</a
										>
									</div>

									<!-- SOSYAL MEDYA  -->
									<table cellpadding="0" cellspacing="0" border="0">
										<tbody>
											<tr>
												<!-- Facebook -->
												<td style="padding-right: 6px;">
													<a href={SOCIAL.facebook} target="_blank" style="text-decoration: none;">
														<img
															src="https://i.ibb.co/GvKg09zZ/facebook-1.png"
															width="24"
															height="24"
															alt="Facebook"
															style="display: block; border: 0;"
														/>
													</a>
												</td>
												<!-- Twitter -->
												<td style="padding-right: 6px;">
													<a href={SOCIAL.twitter} target="_blank" style="text-decoration: none;">
														<img
															src="https://i.ibb.co/hFWYpgNK/twitter-1.png"
															width="24"
															height="24"
															alt="Twitter"
															style="display: block; border: 0;"
														/>
													</a>
												</td>
												<!-- Instagram -->
												<td style="padding-right: 6px;">
													<a href={SOCIAL.instagram} target="_blank" style="text-decoration: none;">
														<img
															src="https://i.ibb.co/0R9FRHjc/instagram-1.png"
															width="24"
															height="24"
															alt="Instagram"
															style="display: block; border: 0;"
														/>
													</a>
												</td>
												<!-- Youtube -->
												<td style="padding-right: 6px;">
													<a href={SOCIAL.youtube} target="_blank" style="text-decoration: none;">
														<img
															src="https://i.ibb.co/0yB3DpBg/youtube-1.png"
															width="24"
															height="24"
															alt="Youtube"
															style="display: block; border: 0;"
														/>
													</a>
												</td>

												<!-- flickr -->
												<td style="padding-right: 6px;">
													<a href={SOCIAL.flickr} target="_blank" style="text-decoration: none;">
														<img
															src="https://i.ibb.co/8gHYJ0V4/flickr-1.png"
															width="24"
															height="24"
															alt="Youtube"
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

			<!-- COPY BUTTON -->
			<div class="mt-8 w-full max-w-sm">
				<button
					on:click={copySignature}
					class="w-full py-4 bg-gradient-to-r from-slate-900 to-black hover:from-slate-800 hover:to-slate-900 text-white font-bold rounded-xl shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 flex items-center justify-center gap-3"
				>
					{#if copied}
						<span class="text-green-400">✓ KOPYALANDI!</span>
					{:else}
						<span>İMZAYI KOPYALA</span>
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
