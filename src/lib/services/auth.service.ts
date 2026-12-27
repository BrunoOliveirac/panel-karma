import axios from "axios";

interface LoginParams {
  email: string;
  password: string;
}

interface RegisterParams extends LoginParams {
  name: string;
}

export class AuthService {
  /**
   * Authenticates via the Next.js BFF (`/api/login`), which stores the
   * access and refresh tokens in HttpOnly cookies without exposing them to JS.
   */
  public login = async (loginParams: LoginParams): Promise<void> => {
    await axios.post("/api/login", loginParams, { withCredentials: true });
  };

  /**
   * Registers a new account via the Next.js BFF (`/api/register`), which
   * stores the access and refresh tokens in HttpOnly cookies.
   */
  public register = async (registerParams: RegisterParams): Promise<void> => {
    await axios.post("/api/register", registerParams, {
      withCredentials: true,
    });
  };
}
