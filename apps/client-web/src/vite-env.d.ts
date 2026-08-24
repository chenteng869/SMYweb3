/// <reference types="vite/client" />

import 'axios';

declare module 'axios' {
  interface AxiosInstance {
    live: AxiosInstance & {
      list: () => Promise<any>;
      myRooms: () => Promise<any>;
      startStream: (roomId: string, data?: Record<string, unknown>) => Promise<any>;
      stopStream: (roomId: string) => Promise<any>;
      streamStatus: (roomId: string) => Promise<any>;
      streamKey: (roomId: string) => Promise<any>;
    };
    video: AxiosInstance & {
      list: () => Promise<any>;
      upload: (formData: FormData) => Promise<any>;
      myList: (params?: Record<string, unknown>) => Promise<any>;
      detail: (id: string) => Promise<any>;
      delete: (id: string) => Promise<any>;
    };
    vmos: AxiosInstance & {
      devices: AxiosInstance & {
        list: (params?: Record<string, string>) => Promise<any>;
        detail: (id: string) => Promise<any>;
        start: (id: string) => Promise<any>;
        stop: (id: string) => Promise<any>;
        reboot: (id: string) => Promise<any>;
      };
      status: () => Promise<any>;
      consoleUrl: () => Promise<any>;
    };
  }
}
