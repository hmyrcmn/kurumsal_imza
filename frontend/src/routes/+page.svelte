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

  // C. Otomatik E-Posta
  const trToEn = (t) => t?.replace(/ğ/g,"g").replace(/Ğ/g,"G").replace(/ü/g,"u").replace(/Ü/g,"U").replace(/ş/g,"s").replace(/Ş/g,"S").replace(/ı/g,"i").replace(/İ/g,"i").replace(/ö/g,"o").replace(/Ö/g,"O").replace(/ç/g,"c").replace(/Ç/g,"C").replace(/\s+/g,"").toLowerCase() || "";
  $: if (!isEmailEdited && (name || surname)) {
      email = `${trToEn(name)}.${trToEn(surname)}@${EMAIL_DOMAIN}`;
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
    if (!auth.token) return;
    isLoading = true;
    try {
      const meRes = await fetch(`${API_URL}/api/users/me`, { headers: { Authorization: `Bearer ${auth.token}` } });
      const meData = await meRes.json();
      // Tüm ilişkileri çek (populate=*)
      const fullRes = await fetch(`${API_URL}/api/users/${meData.id}?populate=*`, { headers: { Authorization: `Bearer ${auth.token}` } });
      let user = await fullRes.json();
      
      // Strapi v4 bazen relationları user objesinin içinde direkt vermez, kontrol etmek lazım
      // Bu kod, gelen verinin yapısına göre esnek davranır.
      
      name = user.name || "";
      surname = user.surname || "";
      extension = user.extension || "";
      if(user.email) { email = user.email; isEmailEdited = true; }

      // 1. Unvanı Yerleştir
      // user.job_title relation'ı doluysa
      if(user.job_title || user.jobTitle) {
         const uJob = user.job_title || user.jobTitle;
         // Unvanı listedeki ID ile eşleştir
         const found = jobTitlesList.find(j => j.id === uJob.id || j.titleTR === uJob.titleTR);
         if(found) selectedTitleId = found.id;
         else {
            // Veritabanındaki unvan listede yoksa 'Diğer' moduna al
            selectedTitleId = "other";
            customTitleInput = uJob.titleTR || uJob.title || "";
         }
      }

      // 2. Birimi Yerleştir
      if(user.unit) {
         // Unit relation ise ismini al, text ise direkt al
         selectedUnitName = (typeof user.unit === 'object') ? (user.unit.name || user.unit.title) : user.unit;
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

    } catch(e) { console.error(e); if(e.message.includes("Forbidden")) handleLogout(); } 
    finally { isLoading = false; }
  }

  function handleLogout() {
    auth.token = ""; isLoggedIn = false; localStorage.removeItem('strapi_jwt');
    name = ""; surname = ""; email = ""; selectedTitleId = ""; selectedUnitName = ""; addressText="";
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
          // Birimler için de endpoint varsa buraya eklenmeli
       ]);
       locationsList = normalize(locRes.data) || [];
       jobTitlesList = normalize(jobRes.data) || [];

       if(locationsList.length > 0) {
           locationId = locationsList[0].id;
           handleLocationChange();
       }
    } catch(e) {}
    const token = localStorage.getItem('strapi_jwt');
    if(token) { auth.token = token; isLoggedIn = true; fetchUserInfo(); }
  });

  const glassCard = "bg-white/10 backdrop-blur-[50px] border border-white/20 rounded-[30px] shadow-2xl overflow-hidden";
  const inputStyle = "w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:bg-black/40 focus:border-cyan-400/50 transition-all text-sm";
  const labelStyle = "text-[11px] font-bold text-cyan-300/80 uppercase tracking-widest mb-1.5 block ml-1";
</script>

<div class="min-h-screen w-full bg-[#050505] font-sans text-white flex items-center justify-center p-4 lg:p-8 relative overflow-hidden">
  
  <!-- BACKGROUND -->
  <div class="fixed inset-0 pointer-events-none">
    <div class="absolute top-[-10%] left-[-10%] w-[600px] h-[600px] bg-cyan-900/20 rounded-full blur-[120px]"></div>
    <div class="absolute bottom-[-10%] right-[-10%] w-[600px] h-[600px] bg-blue-900/20 rounded-full blur-[120px]"></div>
  </div>

  <!-- HEADER -->
  <div class="absolute top-6 left-6 flex items-center gap-4 z-50">
    <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg">
      <span class="font-black text-white text-lg">YEE</span>
    </div>
    <div>
      <h1 class="text-base font-bold text-white">İmza Oluşturucu</h1>
      <p class="text-[11px] text-white/40">Kurumsal Kimlik</p>
    </div>
  </div>

  <div class="absolute top-6 right-6 z-50">
    {#if isLoggedIn}
      <button on:click={handleLogout} class="bg-white/5 hover:bg-red-500/20 text-white/60 hover:text-red-400 px-4 py-2 rounded-full text-xs font-bold border border-white/5">Çıkış</button>
    {:else}
      <button on:click={() => (showLogin = true)} class="bg-white text-black px-6 py-2.5 rounded-full text-xs font-bold hover:scale-105 transition-all">Giriş Yap</button>
    {/if}
  </div>

  <!-- CONTENT -->
  <div class="{glassCard} w-full max-w-[1200px] grid grid-cols-1 lg:grid-cols-12 relative z-10 min-h-[600px]">
    
    <!-- LEFT: FORM -->
    <div class="lg:col-span-5 p-8 border-r border-white/10 bg-black/20 flex flex-col justify-center overflow-y-auto max-h-[90vh]">
      <div class="flex justify-between items-center mb-6">
        <h2 class="text-lg font-medium text-white flex items-center gap-2">
          <span class="w-1 h-5 bg-cyan-400 rounded-full block"></span>
          Bilgilerini Düzenle
        </h2>
      </div>

      <div class="space-y-4">
        <!-- İSİM -->
        <div class="grid grid-cols-2 gap-3">
          <div><label class={labelStyle}>Ad</label><input bind:value={name} class={inputStyle} /></div>
          <div><label class={labelStyle}>Soyad</label><input bind:value={surname} class={inputStyle} /></div>
        </div>

        <!-- UNVAN SEÇİMİ (ZORUNLU LİSTE) -->
        <div>
          <label class={labelStyle}>Unvan</label>
          <div class="relative">
            <select bind:value={selectedTitleId} class="{inputStyle} appearance-none cursor-pointer">
              <option value="" disabled selected>Listeden Seçiniz...</option>
              {#each jobTitlesList as job}
                <option value={job.id} class="bg-[#1a1a1a]">
                  {job.titleTR} {job.titleEN ? `/ ${job.titleEN}` : ''}
                </option>
              {/each}
              <option value="other" class="bg-[#1a1a1a] font-bold text-cyan-400">-- Diğer / Manuel Giriş --</option>
            </select>
            <div class="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 text-[10px] pointer-events-none">▼</div>
          </div>
        </div>

        <!-- MANUEL UNVAN GİRİŞİ (SADECE 'DİĞER' İSE) -->
        {#if selectedTitleId === 'other'}
          <div transition:fade>
            <label class={labelStyle}>Unvan Yazınız</label>
            <input bind:value={customTitleInput} placeholder="Örn: Proje Koordinatörü" class="{inputStyle} border-cyan-500/50" />
          </div>
        {/if}

        <!-- BİRİM SEÇİMİ (ŞARTA BAĞLI: Belirli Unvanlar veya 'Diğer' ise) -->
        {#if showUnitSelect}
          <div transition:fade class="p-3 rounded-xl bg-cyan-900/10 border border-cyan-500/20">
             <label class="{labelStyle} text-cyan-200">Birim Seçimi (Zorunlu)</label>
             <div class="relative">
                <select bind:value={selectedUnitName} class="{inputStyle} appearance-none cursor-pointer border-cyan-500/40 bg-black/40">
                  <option value="">Birim Seçiniz...</option>
                  {#each unitsList as unit}
                    <option value={unit} class="bg-[#1a1a1a]">{unit}</option>
                  {/each}
                </select>
                <div class="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 text-[10px] pointer-events-none">▼</div>
             </div>
          </div>
        {/if}

        <!-- LOKASYON & İLETİŞİM -->
        <div>
           <label class={labelStyle}>Lokasyon</label>
           <div class="relative">
              <select bind:value={locationId} on:change={handleLocationChange} class="{inputStyle} appearance-none cursor-pointer">
                {#each locationsList as l}
                   <option value={l.id} class="bg-[#1a1a1a]">{l.title}</option>
                {/each}
              </select>
              <div class="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 text-[10px] pointer-events-none">▼</div>
           </div>
        </div>

        
        <div class="grid grid-cols-2 gap-3">
             <div><label class={labelStyle}>Telefon</label><input bind:value={phoneText} class={inputStyle} /></div>
             <div><label class={labelStyle}>Dahili</label><input bind:value={extension} class={inputStyle} /></div>
        </div>
        <div><label class={labelStyle}>E-Posta</label><input bind:value={email} on:input={()=>isEmailEdited=true} class={inputStyle} /></div>
      </div>
    </div>

    <!-- RIGHT: PREVIEW -->
    <div class="lg:col-span-7 bg-[#f8fafc] flex flex-col items-center justify-center p-6 lg:p-12">
      
      <!-- SIGNATURE BOX -->
      <div class="w-full bg-white p-8 rounded-xl shadow-2xl border border-slate-100">
        <div id="signature-html">
          <table cellpadding="0" cellspacing="0" border="0" style="font-family: Arial, Helvetica, sans-serif; color: #333333; line-height: 1.2; width: 100%; border-collapse: collapse;">
            <tbody>
              <tr>
                <!-- LOGO -->
                <td valign="top" style="padding-right: 20px; width: 130px; border-right: 2px solid #0891b2;">
                  <a href="https://yee.org.tr" target="_blank"><img src="http://localhost:1337/uploads/logo_54f13ecaa1.png" width="115" style="display: block; border: 0;" alt="YEE Logo" /></a>
                </td>
                
                <!-- TEXT INFO -->
                <td valign="top" style="padding-left: 20px;">
                  
                  <!-- NAME -->
                  <div style="font-size: 16px; font-weight: 700; color: #164e63; margin-bottom: 5px;">
                    {name || 'İSİM'} <span style="text-transform: uppercase;">{surname || 'SOYİSİM'}</span>
                  </div>
                  
                  <!-- JOB TITLE -->
                  {#if displayTitle}
                    <div style="font-size: 14px; color: #64748b; font-weight: 500; font-style: italic; margin-bottom: 5px;">
                      {displayTitle}
                    </div>
                  {/if}

                  <!-- UNIT (Only if needed) -->
                  {#if showUnitSelect && selectedUnitName}
                    <div style="font-size: 13px; color: #0891b2; font-weight: 600; margin-bottom: 10px;">
                      {selectedUnitName}
                    </div>
                  {:else}
                    <!-- If no unit, just a small spacer -->
                    <div style="height: 5px;"></div>
                  {/if}
                  
                  <!-- ADDRESS -->
                  <div style="font-size: 12px; color: #334155; line-height: 1.5; margin-bottom: 8px;">
                     {#if addressText}
                       <div style="margin-bottom: 2px;">
                         <span style="color: #0891b2; font-weight: 700;">Adres:</span> 
                         {@html addressText.replace(/\n/g, '<br/>')}
                       </div>
                     {/if}
                  </div>

                  <!-- CONTACT -->
                  <div style="font-size: 12px; color: #334155; line-height: 1.5; border-top: 1px solid #e2e8f0; padding-top: 8px;">
                     
                     <div style="margin-bottom: 4px;">
                        <span style="color: #0891b2; font-weight: 700;">Tel:</span> {phoneText} 
                        {#if extension} / {extension}{/if}
                        {#if faxText}
                          &nbsp;&nbsp;<span style="color: #cbd5e1;">|</span>&nbsp;&nbsp;
                          <span style="color: #0891b2; font-weight: 700;">Faks:</span> {faxText}
                        {/if}
                     </div>

                     <div style="margin-bottom: 10px;">
                        <span style="color: #0891b2; font-weight: 700;">Web:</span> <a href={`https://${SOCIAL.web}`} style="color:#334155; text-decoration:none;">{SOCIAL.web}</a>
                        &nbsp;&nbsp;<span style="color: #cbd5e1;">|</span>&nbsp;&nbsp;
                        <span style="color: #0891b2; font-weight: 700;">E-Posta:</span> <a href="mailto:{email}" style="color:#334155; text-decoration:none;">{email}</a>
                     </div>

                     <div>
                        <a href={SOCIAL.facebook} target="_blank" style="text-decoration: none; margin-right: 8px;"><img src="https://cdn-icons-png.flaticon.com/512/145/145802.png" width="16" height="16" alt="FB" /></a>
                        <a href={SOCIAL.twitter} target="_blank" style="text-decoration: none; margin-right: 8px;"><img src="https://cdn-icons-png.flaticon.com/512/145/145812.png" width="16" height="16" alt="TW" /></a>
                        <a href={SOCIAL.instagram} target="_blank" style="text-decoration: none; margin-right: 8px;"><img src="https://cdn-icons-png.flaticon.com/512/3955/3955024.png" width="16" height="16" alt="IG" /></a>
                        <a href={SOCIAL.youtube} target="_blank" style="text-decoration: none;"><img src="https://cdn-icons-png.flaticon.com/512/1384/1384060.png" width="16" height="16" alt="YT" /></a>
                     </div>

                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="mt-8 w-full max-w-sm">
        <button on:click={copySignature} class="w-full py-4 bg-slate-900 hover:bg-black text-white font-bold rounded-xl shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all flex items-center justify-center gap-3 group">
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
    <div transition:fade class="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-6">
      <div class="bg-[#121212] border border-white/10 p-10 rounded-[32px] w-full max-w-[400px] relative">
        <button on:click={() => (showLogin = false)} class="absolute top-6 right-6 text-white/20 hover:text-white">✕</button>
        <h3 class="text-2xl font-bold text-white text-center mb-2">Giriş Yap</h3>
        <div class="space-y-4 mt-8">
          <input type="text" bind:value={auth.email} class="{inputStyle} bg-black/50" placeholder="Kullanıcı Adı" />
          <input type="password" bind:value={auth.password} class="{inputStyle} bg-black/50" placeholder="Şifre" />
        </div>
        <button on:click={handleLogin} disabled={isLoading} class="w-full mt-8 py-3.5 bg-gradient-to-r from-cyan-600 to-blue-600 text-white font-bold rounded-xl transition-all">
          {isLoading ? '...' : 'GİRİŞ YAP'}
        </button>
      </div>
    </div>
  {/if}
</div>