<script>
  import { onMount } from 'svelte';
  import { fade, scale } from 'svelte/transition';

  // --- 1. AYARLAR & SABİTLER ---
  // Yayına alırken burayı sunucu adresinizle değiştirin
  const API_URL = "http://localhost:1337"; 
  
  // Kurumsal Sosyal Medya Linkleri (Sabit)
  const SOCIAL = {
    web: "yee.org.tr",
    facebook: "https://www.facebook.com/yeeorgtr",
    twitter: "https://twitter.com/yeeorgtr",
    instagram: "https://www.instagram.com/yeeorgtr",
    youtube: "https://www.youtube.com/user/yeeorgtr"
  };

  // --- 2. STATE (DURUM) YÖNETİMİ ---
  // Form Verileri
  let name = "";
  let surname = "";
  let title = "";
  let email = "";
  let location = "";
  let extension = "";

  // Listeler
  let locationsList = [];
  let jobTitlesList = [];
  
  // UI Kontrol
  let selectedLocDetails = null;
  let showLogin = false;
  let isLoggedIn = false;
  let isLoading = false;
  let copied = false;

  // Auth
  let auth = { email: "", password: "", token: "" };

  // --- 3. YARDIMCI FONKSİYONLAR ---

  // Türkçe Karakter Dönüştürücü (Daha kapsamlı)
  const trToEn = (text) => {
    if (!text) return "";
    return text
      .replace(/ğ/g, "g").replace(/Ğ/g, "G")
      .replace(/ü/g, "u").replace(/Ü/g, "U")
      .replace(/ş/g, "s").replace(/Ş/g, "S")
      .replace(/ı/g, "i").replace(/İ/g, "i")
      .replace(/ö/g, "o").replace(/Ö/g, "O")
      .replace(/ç/g, "c").replace(/Ç/g, "C")
      .replace(/\s+/g, "") // Boşlukları sil
      .toLowerCase();
  };

  // --- 4. REAKTİVİTE (OTOMATİK HESAPLAMALAR) ---
  
  // Ad veya Soyad değiştiğinde E-postayı otomatik üret
  // (Kullanıcı e-postayı elle düzeltirse, bu akış bozulmaz ancak yine de öneri sunar)
  $: autoEmail = `${trToEn(name)}.${trToEn(surname)}@yee.org.tr`;
  
  // Eğer e-posta boşsa veya otomatik formata benziyorsa güncelle. 
  // Kullanıcı tamamen custom bir şey yazdıysa dokunma.
  $: if ((name || surname) && (!email || email.includes('@yee.org.tr'))) {
      email = autoEmail;
  }

  // Lokasyon seçildiğinde detayları bul
  $: selectedLocDetails = location ? locationsList.find(l => l.title === location) : null;


  // --- 5. API İŞLEMLERİ ---

  async function handleLogin() {
    if(!auth.email || !auth.password) return alert("Lütfen bilgileri eksiksiz giriniz.");
    isLoading = true;
    try {
      const res = await fetch(`${API_URL}/api/auth/local`, {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ identifier: auth.email, password: auth.password })
      });
      const data = await res.json();
      
      if(data.jwt) {
        auth.token = data.jwt;
        isLoggedIn = true;
        showLogin = false;
        localStorage.setItem('strapi_jwt', data.jwt);
        await fetchUserInfo(); // Giriş başarılıysa verileri çek
      } else {
        alert("Giriş başarısız. Bilgilerinizi kontrol ediniz.");
      }
    } catch(e) { 
      console.error(e);
      alert("Sunucuya bağlanılamadı."); 
    } finally {
      isLoading = false;
    }
  }

  async function fetchUserInfo() {
    if (!auth.token) return;
    isLoading = true;
    try {
      // 1. Kullanıcı ID'sini al
      const meRes = await fetch(`${API_URL}/api/users/me`, { 
        headers: { Authorization: `Bearer ${auth.token}` } 
      });
      if (!meRes.ok) throw new Error("Token geçersiz");
      const meData = await meRes.json();

      // 2. Kullanıcı detaylarını (ilişkili tablolarla) al
      const fullRes = await fetch(`${API_URL}/api/users/${meData.id}?populate=*`, { 
        headers: { Authorization: `Bearer ${auth.token}` } 
      });
      const user = await fullRes.json();

      // 3. Formu Doldur (Güvenli atama)
      name = user.name || "";
      surname = user.surname || "";
      extension = user.extension || "";
      email = user.email || ""; // Sistemdeki maili öncelikli al

      // Unvan Atama
      if (user.jobTitle || user.job_title) {
        const j = user.jobTitle || user.job_title;
        // Eğer veritabanında TR/EN ayrıysa birleştir, yoksa düz metni al
        title = (j.titleTR && j.titleEN) 
          ? `${j.titleTR} / ${j.titleEN}` 
          : (j.title || "");
      }

      // Lokasyon Atama
      if (user.location) {
        location = user.location.title || "";
      }

    } catch(e) {
      console.error("Veri çekme hatası:", e);
      // Token hatası ise çıkış yap
      if(e.message === "Token geçersiz") handleLogout();
    } finally {
      isLoading = false;
    }
  }

  function handleLogout() {
    auth.token = ""; 
    isLoggedIn = false;
    localStorage.removeItem('strapi_jwt');
    // Formu temizle
    name=""; surname=""; title=""; email=""; location=""; extension="";
  }

  function copySignature() {
    const el = document.getElementById('signature-html');
    if (!el) return;
    
    // Seçim oluştur
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection();
    sel.removeAllRanges(); 
    sel.addRange(range);
    
    try {
      document.execCommand('copy');
      copied = true; 
      setTimeout(() => copied = false, 2500);
    } catch (err) {
      alert("Kopyalama başarısız oldu. Lütfen manuel seçip kopyalayın.");
    }
    
    sel.removeAllRanges();
  }

  // --- BAŞLANGIÇ ---
  onMount(async () => {
    // Dropdown verilerini çek
    try {
       const [lRes, tRes] = await Promise.all([
         fetch(`${API_URL}/api/locations`).then(r => r.json()),
         fetch(`${API_URL}/api/job-titles`).then(r => r.json())
       ]);
       locationsList = lRes.data || [];
       jobTitlesList = tRes.data || [];
    } catch(e) {
      console.log("Liste verileri çekilemedi (API kapalı olabilir).");
    }

    // Oturum kontrolü
    const token = localStorage.getItem('strapi_jwt');
    if(token) { 
      auth.token = token; 
      isLoggedIn = true; 
      // Sayfa yenilendiğinde de verileri tazeleyelim
      fetchUserInfo();
    }
  });

  // Stil Tanımları
  const glassCard = "bg-white/10 backdrop-blur-[50px] border border-white/20 rounded-[30px] shadow-2xl overflow-hidden";
  const inputStyle = "w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:bg-black/40 focus:border-cyan-400/50 transition-all text-sm";
  const labelStyle = "text-[11px] font-bold text-cyan-300/80 uppercase tracking-widest mb-1.5 block ml-1";
</script>

<div class="min-h-screen w-full bg-[#050505] font-sans text-white flex items-center justify-center p-4 lg:p-8 relative overflow-hidden selection:bg-cyan-500/30">
	
  <!-- ARKA PLAN EFEKTLERİ -->
	<div class="fixed inset-0 pointer-events-none">
		<div class="absolute top-[-10%] left-[-10%] w-[600px] h-[600px] bg-cyan-900/20 rounded-full blur-[120px]"></div>
		<div class="absolute bottom-[-10%] right-[-10%] w-[600px] h-[600px] bg-blue-900/20 rounded-full blur-[120px]"></div>
    <div class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.03]"></div>
	</div>

	<!-- HEADER -->
	<div class="absolute top-6 left-6 lg:top-10 lg:left-10 flex items-center gap-4 z-50">
		<div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-900/50">
			<span class="font-black text-white text-lg tracking-tighter">YEE</span>
		</div>
		<div>
			<h1 class="text-base font-bold text-white tracking-wide">İmza Oluşturucu</h1>
			<p class="text-[11px] text-white/40">Kurumsal Kimlik Sistemi</p>
		</div>
	</div>

	<div class="absolute top-6 right-6 lg:top-10 lg:right-10 z-50">
		{#if isLoggedIn}
      <div class="flex items-center gap-4">
        <span class="text-xs text-white/40 hidden sm:block">Hoşgeldin, {name || 'Kullanıcı'}</span>
        <button
          on:click={handleLogout}
          class="bg-white/5 hover:bg-red-500/20 text-white/60 hover:text-red-400 px-4 py-2 rounded-full text-xs font-bold transition-all border border-white/5"
          >Çıkış</button
        >
      </div>
		{:else}
			<button
				on:click={() => (showLogin = true)}
				class="bg-white text-black px-6 py-2.5 rounded-full text-xs font-bold hover:scale-105 hover:shadow-[0_0_20px_rgba(255,255,255,0.3)] transition-all"
				>Giriş Yap</button
			>
		{/if}
	</div>

	<!-- ANA PANEL -->
	<div class="{glassCard} w-full max-w-[1100px] grid grid-cols-1 lg:grid-cols-12 relative z-10 min-h-[600px]">
		
    <!-- SOL: FORM EDİTÖRÜ (4 Kolon) -->
		<div class="lg:col-span-4 p-8 border-b lg:border-b-0 lg:border-r border-white/10 bg-black/20 flex flex-col justify-center">
			<div class="flex justify-between items-center mb-8">
				<h2 class="text-lg font-medium text-white flex items-center gap-2">
          <span class="w-1 h-5 bg-cyan-400 rounded-full block"></span>
          Bilgilerini Düzenle
        </h2>
        {#if isLoggedIn}
          <button on:click={fetchUserInfo} class="text-[10px] text-cyan-400 hover:text-cyan-300 transition-colors" title="Bilgileri Sıfırla">
            ↺ Sıfırla
          </button>
        {/if}
			</div>

			<div class="space-y-5">
				<div class="grid grid-cols-2 gap-3">
					<div>
						<label class={labelStyle}>Ad</label>
            <input bind:value={name} class={inputStyle} placeholder="Adınız" />
					</div>
					<div>
						<label class={labelStyle}>Soyad</label>
            <input bind:value={surname} class={inputStyle} placeholder="Soyadınız" />
					</div>
				</div>

				<div>
					<label class={labelStyle}>Unvan</label>
          <!-- Hem seçim yapılabilir hem de elle yazılabilir -->
					<div class="relative group">
						<input 
              bind:value={title} 
              class="{inputStyle} pr-8 group-hover:border-white/20" 
              placeholder="Örn: Uzman / Specialist" 
              list="titles"
            />
            <datalist id="titles">
              {#each jobTitlesList as j}
								<option value="{j.titleTR} / {j.titleEN}"></option>
							{/each}
            </datalist>
            <div class="absolute right-3 top-1/2 -translate-y-1/2 text-white/20 pointer-events-none">✎</div>
					</div>
          <p class="text-[9px] text-white/30 mt-1 ml-1">* Listeden seçebilir veya elle düzeltebilirsiniz.</p>
				</div>

				<div>
					<label class={labelStyle}>E-Posta</label>
          <input bind:value={email} class={inputStyle} placeholder="ad.soyad@yee.org.tr" />
				</div>

				<div>
					<label class={labelStyle}>Lokasyon</label>
					<div class="relative">
						<select bind:value={location} class="{inputStyle} appearance-none cursor-pointer text-white/90">
							<option value="" class="bg-[#1a1a1a] text-gray-500">Lokasyon Seçiniz...</option>
							{#each locationsList as l}
								<option value={l.title} class="bg-[#1a1a1a]">{l.title}</option>
							{/each}
						</select>
						<div class="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 text-[10px] pointer-events-none">▼</div>
					</div>
				</div>

				<div>
					<label class={labelStyle}>Dahili No</label>
          <input bind:value={extension} class={inputStyle} placeholder="Örn: 1234" />
				</div>
			</div>
		</div>

		<!-- SAĞ: CANLI ÖNİZLEME (8 Kolon) -->
		<div class="lg:col-span-8 bg-[#f8fafc] relative flex flex-col items-center justify-center p-6 lg:p-12">
			
      <!-- Önizleme Başlığı -->
      <div class="absolute top-6 left-6 flex items-center gap-2 opacity-40">
        <div class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
        <span class="text-[10px] uppercase font-bold tracking-widest text-slate-900">Canlı Önizleme</span>
      </div>

			<!-- İMZA KARTI (BEYAZ KAĞIT) -->
			<div class="w-full max-w-2xl bg-white p-10 rounded-xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)] border border-slate-100 transition-all duration-300">
				
        <!-- *** HTML İMZA ALANI (KOPYALANACAK ALAN) *** -->
				<div id="signature-html">
					<table cellpadding="0" cellspacing="0" border="0" style="font-family: Arial, Helvetica, sans-serif; color: #333333; line-height: 1.2; width: 100%; border-collapse: collapse;">
						<tbody>
							<tr>
								<!-- LOGO -->
								<td valign="top" style="padding-right: 24px; width: 130px; border-right: 2px solid #0891b2;">
                  <!-- Logo Yolu: Public klasörüne logo.png koyunuz veya tam URL veriniz -->
									<a href="https://yee.org.tr" target="_blank">
                    <img src="/logo.png" width="120" style="display: block; border: 0;" alt="YEE Logo" />
                  </a>
								</td>
								
                <!-- İÇERİK -->
								<td valign="top" style="padding-left: 24px;">
									
                  <!-- İsim Soyisim -->
									<div style="font-size: 18px; font-weight: 700; color: #164e63; margin-bottom: 4px; letter-spacing: -0.5px;">
										{name || 'Ad'} <span style="text-transform: uppercase;">{surname || 'Soyad'}</span>
									</div>
									
                  <!-- Unvan -->
									<div style="font-size: 13px; color: #64748b; font-weight: 500; font-style: italic; margin-bottom: 14px; padding-bottom: 8px; border-bottom: 1px solid #e2e8f0; display: inline-block; min-width: 200px;">
										{title || 'Unvan Bilgisi'}
									</div>
									
                  <!-- İletişim Bilgileri -->
									<div style="font-size: 12px; color: #334155; line-height: 1.6;">
										
                    <!-- Adres -->
                    {#if selectedLocDetails?.adress}
										<div style="margin-bottom: 4px;">
											<span style="color: #0891b2; font-weight: 700;">A:</span>
											{selectedLocDetails.adress}
										</div>
                    {/if}

                    <!-- Telefon & Faks -->
										<div style="margin-bottom: 4px;">
                      {#if selectedLocDetails?.fixedPhone}
											  <span style="color: #0891b2; font-weight: 700;">T:</span> {selectedLocDetails.fixedPhone}
                      {/if}
											{#if extension}
												<span style="color: #94a3b8;">/</span> {extension}
											{/if}
											{#if selectedLocDetails?.fax}
												&nbsp;<span style="color: #cbd5e1;">|</span>&nbsp; 
                        <span style="color: #0891b2; font-weight: 700;">F:</span> {selectedLocDetails.fax}
                      {/if}
										</div>
                    
                    <!-- E-posta & Web -->
										<div style="margin-bottom: 12px;">
											<span style="color: #0891b2; font-weight: 700;">E:</span>
											<a href="mailto:{email}" style="color:#334155; text-decoration:none; border-bottom: 1px dotted #94a3b8;">{email}</a>
											&nbsp;<span style="color: #cbd5e1;">|</span>&nbsp;
											<span style="color: #0891b2; font-weight: 700;">W:</span>
											<a href={`https://${SOCIAL.web}`} target="_blank" style="color:#334155; text-decoration:none; border-bottom: 1px dotted #94a3b8;">{SOCIAL.web}</a>
										</div>

										<!-- Sosyal Medya İkonları (Resmi Linkler) -->
										<div style="padding-top: 8px;">
											<a href={SOCIAL.facebook} target="_blank" style="text-decoration: none; display: inline-block; margin-right: 10px;">
                        <img src="https://cdn-icons-png.flaticon.com/512/145/145802.png" width="20" height="20" alt="FB" style="display:block;" />
											</a>
											<a href={SOCIAL.twitter} target="_blank" style="text-decoration: none; display: inline-block; margin-right: 10px;">
                        <img src="https://cdn-icons-png.flaticon.com/512/145/145812.png" width="20" height="20" alt="TW" style="display:block;" />
											</a>
											<a href={SOCIAL.instagram} target="_blank" style="text-decoration: none; display: inline-block; margin-right: 10px;">
                        <img src="https://cdn-icons-png.flaticon.com/512/3955/3955024.png" width="20" height="20" alt="IG" style="display:block;" />
											</a>
											<a href={SOCIAL.youtube} target="_blank" style="text-decoration: none; display: inline-block;">
                        <img src="https://cdn-icons-png.flaticon.com/512/1384/1384060.png" width="20" height="20" alt="YT" style="display:block;" />
											</a>
										</div>
									</div>
								</td>
							</tr>
						</tbody>
					</table>
				</div>
        <!-- *** HTML İMZA ALANI SONU *** -->

			</div>

      <!-- COPY ACTION -->
			<div class="mt-8 w-full max-w-sm flex flex-col items-center gap-3">
				<button
					on:click={copySignature}
					class="w-full py-4 bg-slate-900 hover:bg-black text-white font-bold rounded-xl shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all flex items-center justify-center gap-3 group"
				>
					{#if copied}
						<span class="text-green-400 flex items-center gap-2" in:scale>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
              KOPYALANDI!
            </span>
					{:else}
						<span class="group-hover:tracking-wider transition-all">İMZAYI KOPYALA</span>
					{/if}
				</button>
        <p class="text-[10px] text-slate-400 text-center max-w-xs">
          Kopyaladıktan sonra Outlook "İmzalar" bölümüne gidip <strong>CTRL+V</strong> ile yapıştırınız.
        </p>
			</div>
		</div>
	</div>

	<!-- LOGIN MODAL -->
	{#if showLogin}
		<div transition:fade class="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-6">
			<div class="bg-[#121212] border border-white/10 p-10 rounded-[32px] w-full max-w-[400px] relative shadow-2xl ring-1 ring-white/5">
				<button on:click={() => (showLogin = false)} class="absolute top-6 right-6 text-white/20 hover:text-white transition-colors">✕</button>
				
        <div class="text-center mb-8">
          <div class="w-12 h-12 bg-cyan-500/20 text-cyan-400 rounded-full flex items-center justify-center mx-auto mb-4 text-xl">🔒</div>
          <h3 class="text-2xl font-bold text-white">Personel Girişi</h3>
          <p class="text-white/40 text-sm mt-2">Kurumsal kimlik bilgilerinizle giriş yapın.</p>
        </div>

				<div class="space-y-4">
          <input type="text" bind:value={auth.email} class="{inputStyle} bg-black/50" placeholder="Kullanıcı Adı veya E-Posta" />
          <input type="password" bind:value={auth.password} class="{inputStyle} bg-black/50" placeholder="Şifre" />
        </div>

				<button
					on:click={handleLogin}
					disabled={isLoading}
					class="w-full mt-8 py-3.5 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
				>
          {isLoading ? 'Giriş Yapılıyor...' : 'GİRİŞ YAP'}
        </button>
			</div>
		</div>
	{/if}
</div>