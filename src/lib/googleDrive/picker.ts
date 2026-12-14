const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
const googlePickerApiKey = process.env.NEXT_PUBLIC_GOOGLE_PICKER_API_KEY;
const googleDriveAppId = process.env.NEXT_PUBLIC_GOOGLE_DRIVE_APP_ID;
const driveFileScope = "https://www.googleapis.com/auth/drive.file";

const loadScript = (src: string) =>
  new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error("Não foi possível carregar os serviços do Google."));
    };
    document.head.appendChild(script);
  });

let identityPromise: Promise<void> | undefined;
let pickerPromise: Promise<void> | undefined;
let uploadAuthorization:
  | {
      userId: string;
      accessToken: string;
      expiresAt: number;
    }
  | undefined;
let uploadAuthorizationVersion = 0;

export const clearGoogleDriveUploadAuthorization = (accessToken?: string) => {
  if (accessToken && uploadAuthorization?.accessToken !== accessToken) return;
  uploadAuthorization = undefined;
  uploadAuthorizationVersion += 1;
};

export const prepareGoogleDriveAuthorization = () => {
  identityPromise ??= loadScript(
    "https://accounts.google.com/gsi/client",
  ).catch((error) => {
    identityPromise = undefined;
    throw error;
  });
  return identityPromise;
};

const loadGooglePicker = () => {
  pickerPromise ??= loadScript("https://apis.google.com/js/api.js")
    .then(
      () =>
        new Promise<void>((resolve, reject) => {
          const onError = () =>
            reject(
              new Error("Não foi possível carregar o seletor do Google Drive."),
            );
          gapi.load("picker", {
            callback: resolve,
            onerror: onError,
            ontimeout: onError,
            timeout: 15_000,
          });
        }),
    )
    .catch((error) => {
      pickerPromise = undefined;
      throw error;
    });
  return pickerPromise;
};

const requestGoogleDriveToken = async (prompt: "select_account" | "") => {
  if (!googleClientId) {
    throw new Error(
      "A autorização do Google Drive ainda não foi configurada no Praças.",
    );
  }
  if (!window.google?.accounts?.oauth2) {
    await prepareGoogleDriveAuthorization();
  }

  return new Promise<google.accounts.oauth2.TokenResponse | null>(
    (resolve, reject) => {
      google.accounts.oauth2
        .initTokenClient({
          client_id: googleClientId,
          scope: driveFileScope,
          include_granted_scopes: false,
          callback: (response) => {
            if (response.error === "access_denied") {
              resolve(null);
            } else if (
              response.error ||
              !response.access_token ||
              !google.accounts.oauth2.hasGrantedAllScopes(
                response,
                driveFileScope,
              )
            ) {
              reject(
                new Error(
                  "Não foi possível autorizar o acesso ao Google Drive.",
                ),
              );
            } else {
              resolve(response);
            }
          },
          error_callback: ({ type }) => {
            if (type === "popup_closed") {
              resolve(null);
            } else {
              reject(
                new Error(
                  "Não foi possível abrir a autorização do Google. Verifique se pop-ups estão permitidos.",
                ),
              );
            }
          },
        })
        .requestAccessToken({ prompt });
    },
  );
};

const cacheGoogleDriveUploadAuthorization = (
  userId: string,
  authorization: google.accounts.oauth2.TokenResponse,
) => {
  uploadAuthorization = {
    userId,
    accessToken: authorization.access_token,
    expiresAt: Date.now() + Number(authorization.expires_in) * 1000,
  };
};

export const requestGoogleDriveAccessToken = async (userId?: string) => {
  const version = uploadAuthorizationVersion;
  const authorization = await requestGoogleDriveToken("select_account");
  if (!authorization || version !== uploadAuthorizationVersion) return null;

  // Replace the previous token because explicit selection can change accounts.
  clearGoogleDriveUploadAuthorization();
  if (userId) {
    cacheGoogleDriveUploadAuthorization(userId, authorization);
  }
  return authorization.access_token;
};

export const getGoogleDriveUploadAccessToken = async (userId?: string) => {
  if (!userId) return requestGoogleDriveAccessToken();

  const current = uploadAuthorization;
  if (current?.userId === userId && current.expiresAt > Date.now() + 30_000) {
    return current.accessToken;
  }
  if (current && current.userId !== userId) {
    clearGoogleDriveUploadAuthorization();
  }

  const version = uploadAuthorizationVersion;
  const authorization = await requestGoogleDriveToken(
    current?.userId === userId ? "" : "select_account",
  );
  if (!authorization || version !== uploadAuthorizationVersion) return null;

  cacheGoogleDriveUploadAuthorization(userId, authorization);
  return authorization.access_token;
};

export const createGoogleDrivePickerBuilder = async (accessToken: string) => {
  if (!googlePickerApiKey || !googleDriveAppId) {
    throw new Error(
      "O seletor do Google Drive ainda não foi configurado no Praças.",
    );
  }
  await loadGooglePicker();
  return new google.picker.PickerBuilder()
    .setDeveloperKey(googlePickerApiKey)
    .setAppId(googleDriveAppId)
    .setOAuthToken(accessToken)
    .setOrigin(window.location.origin);
};

export const selectGoogleDriveFolder = async (
  accessToken: string,
  { folderId, title }: { folderId?: string; title?: string } = {},
) => {
  const builder = await createGoogleDrivePickerBuilder(accessToken);
  const pickerApi = google.picker;
  const view = new pickerApi.DocsView(pickerApi.ViewId.FOLDERS)
    .setIncludeFolders(true)
    .setSelectFolderEnabled(true)
    .setMode(pickerApi.DocsViewMode.LIST);

  if (folderId) view.setFileIds(folderId);
  builder.addView(view);
  if (!folderId) {
    builder.addView(
      new pickerApi.DocsView(pickerApi.ViewId.FOLDERS)
        .setEnableDrives(true)
        .setIncludeFolders(true)
        .setSelectFolderEnabled(true)
        .setMode(pickerApi.DocsViewMode.LIST),
    );
  }

  return new Promise<google.picker.DocumentObject | null>((resolve, reject) => {
    const picker = builder
      .setTitle(
        title ??
          (folderId ?
            "Selecione a mesma pasta informada para autorizar o acesso"
          : "Selecione uma pasta no Google Drive"),
      )
      .setCallback((response) => {
        if (response.action === "cancel") {
          resolve(null);
        } else if (response.action === "error") {
          reject(
            new Error(
              "Não foi possível abrir a pasta no seletor do Google Drive.",
            ),
          );
        } else if (response.action === "picked") {
          const selectedFolder = response.docs?.[0];
          if (
            selectedFolder?.id &&
            (!folderId || selectedFolder.id === folderId)
          ) {
            resolve(selectedFolder);
          } else {
            reject(
              new Error("Selecione a mesma pasta informada na avaliação."),
            );
          }
        }
      })
      .build();

    picker.setVisible(true);
  });
};
