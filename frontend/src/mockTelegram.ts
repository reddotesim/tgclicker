// Inject mock Telegram interface when running in standard desktop web browsers
if (typeof window !== 'undefined' && (!window.Telegram || !window.Telegram.WebApp?.initData)) {
  console.log('⚡ [Telegram SDK Mock] Native SDK missing. Injecting browser mockup wrapper...');

  // Generate a valid mock initData query string
  // To verify signature validation locally, we set standard properties.
  // The backend will bypass signature validation if BYPASS_INIT_DATA_VAL_LOCAL=true is active.
  const mockUser = {
    id: 8888,
    first_name: 'Test User 8888',
    last_name: 'Champion',
    username: 'test_user_8888',
    language_code: 'en',
    is_premium: true,
  };

  const mockInitParams = new URLSearchParams();
  mockInitParams.set('query_id', 'AAHdJuMmAAAAAN0m4ya1d8e9');
  mockInitParams.set('user', JSON.stringify(mockUser));
  mockInitParams.set('auth_date', Math.floor(Date.now() / 1000).toString());
  mockInitParams.set('hash', 'mocked_signature_hash_value');

  const mockInitData = mockInitParams.toString();

  (window as any).Telegram = {
    WebApp: {
      initData: mockInitData,
      initDataUnsafe: {
        query_id: 'AAHdJuMmAAAAAN0m4ya1d8e9',
        user: mockUser,
        auth_date: Math.floor(Date.now() / 1000).toString(),
        hash: 'mocked_signature_hash_value',
      },
      version: '7.0',
      platform: 'browser',
      colorScheme: 'dark',
      themeParams: {
        bg_color: '#020617',
        text_color: '#ffffff',
        hint_color: '#64748b',
        link_color: '#38bdf8',
        button_color: '#0098ea',
        button_text_color: '#ffffff',
        secondary_bg_color: '#0f172a',
      },
      isExpanded: true,
      viewportHeight: 800,
      viewportStableHeight: 800,
      headerColor: '#020617',
      backgroundColor: '#020617',
      isClosingConfirmationEnabled: false,
      BackButton: {
        isVisible: false,
        show: () => console.log('[Mock SDK] BackButton show'),
        hide: () => console.log('[Mock SDK] BackButton hide'),
        onClick: (_cb: any) => console.log('[Mock SDK] BackButton onClick listener added'),
        offClick: (_cb: any) => console.log('[Mock SDK] BackButton offClick listener removed'),
      },
      MainButton: {
        text: 'Pay',
        color: '#0098ea',
        textColor: '#ffffff',
        isVisible: false,
        isActive: false,
        isProgressVisible: false,
        show: () => console.log('[Mock SDK] MainButton show'),
        hide: () => console.log('[Mock SDK] MainButton hide'),
        enable: () => console.log('[Mock SDK] MainButton enable'),
        disable: () => console.log('[Mock SDK] MainButton disable'),
        showProgress: () => console.log('[Mock SDK] MainButton showProgress'),
        hideProgress: () => console.log('[Mock SDK] MainButton hideProgress'),
        onClick: (_cb: any) => console.log('[Mock SDK] MainButton onClick listener added'),
        offClick: (_cb: any) => console.log('[Mock SDK] MainButton offClick listener removed'),
        setText: (text: string) => console.log(`[Mock SDK] MainButton setText: ${text}`),
        setParams: (params: any) => console.log('[Mock SDK] MainButton setParams:', params),
      },
      HapticFeedback: {
        impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => {
          console.log(`📳 [Mock Haptic] Impact: ${style}`);
        },
        notificationOccurred: (type: 'error' | 'success' | 'warning') => {
          console.log(`📳 [Mock Haptic] Notification: ${type}`);
        },
        selectionChanged: () => {
          console.log('📳 [Mock Haptic] Selection changed');
        },
      },
      ready: () => console.log('⚡ [Mock SDK] WebApp is ready.'),
      expand: () => console.log('⚡ [Mock SDK] WebApp expanded to full height.'),
      close: () => console.log('⚡ [Mock SDK] WebApp closed.'),
      sendData: (data: string) => console.log(`⚡ [Mock SDK] SendData to bot: ${data}`),
      showAlert: (message: string, callback?: () => void) => {
        alert(message);
        if (callback) callback();
      },
      showConfirm: (message: string, callback?: (ok: boolean) => void) => {
        const ok = confirm(message);
        if (callback) callback(ok);
      },
    },
  };
}

export {};
