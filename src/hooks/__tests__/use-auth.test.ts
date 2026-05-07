import { describe, test, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useAuth } from "../use-auth";

// ── Dependencies ──────────────────────────────────────────────────────────────

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock("@/actions", () => ({
  signIn: vi.fn(),
  signUp: vi.fn(),
}));

vi.mock("@/lib/anon-work-tracker", () => ({
  getAnonWorkData: vi.fn(),
  clearAnonWork: vi.fn(),
}));

vi.mock("@/actions/get-projects", () => ({
  getProjects: vi.fn(),
}));

vi.mock("@/actions/create-project", () => ({
  createProject: vi.fn(),
}));

// ── Imports after mocks ───────────────────────────────────────────────────────

import { signIn as signInAction, signUp as signUpAction, type AuthResult } from "@/actions";
import { getAnonWorkData, clearAnonWork } from "@/lib/anon-work-tracker";
import { getProjects } from "@/actions/get-projects";
import { createProject } from "@/actions/create-project";

// ── Helpers ───────────────────────────────────────────────────────────────────

function setup() {
  return renderHook(() => useAuth());
}

beforeEach(() => {
  vi.clearAllMocks();
  (getAnonWorkData as ReturnType<typeof vi.fn>).mockReturnValue(null);
  (getProjects as ReturnType<typeof vi.fn>).mockResolvedValue([]);
  (createProject as ReturnType<typeof vi.fn>).mockResolvedValue({ id: "new-project-id" });
});

afterEach(() => {
  vi.restoreAllMocks();
});

// ── Initial state ─────────────────────────────────────────────────────────────

describe("initial state", () => {
  test("isLoading starts as false", () => {
    const { result } = setup();
    expect(result.current.isLoading).toBe(false);
  });

  test("exposes signIn and signUp functions", () => {
    const { result } = setup();
    expect(typeof result.current.signIn).toBe("function");
    expect(typeof result.current.signUp).toBe("function");
  });
});

// ── signIn ────────────────────────────────────────────────────────────────────

describe("signIn", () => {
  test("sets isLoading to true during execution and false after", async () => {
    let resolveAction!: (v: { success: boolean }) => void;
    const deferred = new Promise<{ success: boolean }>((res) => {
      resolveAction = res;
    });
    (signInAction as ReturnType<typeof vi.fn>).mockReturnValue(deferred);

    const { result } = setup();

    // Start the call without awaiting so we can inspect mid-flight state
    let signInPromise: Promise<unknown>;
    act(() => {
      signInPromise = result.current.signIn("user@example.com", "password123");
    });

    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      resolveAction({ success: false });
      await signInPromise!;
    });

    expect(result.current.isLoading).toBe(false);
  });

  test("calls signInAction with email and password", async () => {
    (signInAction as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true });

    const { result } = setup();
    await act(async () => {
      await result.current.signIn("user@example.com", "pass");
    });

    expect(signInAction).toHaveBeenCalledWith("user@example.com", "pass");
  });

  test("returns the result from signInAction", async () => {
    const mockResult: AuthResult = { success: false, error: "Invalid credentials" };
    (signInAction as ReturnType<typeof vi.fn>).mockResolvedValue(mockResult);

    const { result } = setup();
    let returnValue: AuthResult | undefined;

    await act(async () => {
      returnValue = await result.current.signIn("user@example.com", "wrong");
    });

    expect(returnValue).toEqual(mockResult);
  });

  test("does not call handlePostSignIn when result.success is false", async () => {
    (signInAction as ReturnType<typeof vi.fn>).mockResolvedValue({ success: false });

    const { result } = setup();
    await act(async () => {
      await result.current.signIn("user@example.com", "wrong");
    });

    expect(mockPush).not.toHaveBeenCalled();
    expect(createProject).not.toHaveBeenCalled();
    expect(getProjects).not.toHaveBeenCalled();
  });

  test("sets isLoading to false even when signInAction throws", async () => {
    (signInAction as ReturnType<typeof vi.fn>).mockRejectedValue(new Error("Network error"));

    const { result } = setup();
    await act(async () => {
      await result.current.signIn("user@example.com", "pass").catch(() => {});
    });

    expect(result.current.isLoading).toBe(false);
  });
});

// ── signUp ────────────────────────────────────────────────────────────────────

describe("signUp", () => {
  test("sets isLoading to true during execution and false after", async () => {
    let resolveAction!: (v: { success: boolean }) => void;
    const deferred = new Promise<{ success: boolean }>((res) => {
      resolveAction = res;
    });
    (signUpAction as ReturnType<typeof vi.fn>).mockReturnValue(deferred);

    const { result } = setup();

    let signUpPromise: Promise<unknown>;
    act(() => {
      signUpPromise = result.current.signUp("new@example.com", "password");
    });

    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      resolveAction({ success: false });
      await signUpPromise!;
    });

    expect(result.current.isLoading).toBe(false);
  });

  test("calls signUpAction with email and password", async () => {
    (signUpAction as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true });

    const { result } = setup();
    await act(async () => {
      await result.current.signUp("new@example.com", "securepass");
    });

    expect(signUpAction).toHaveBeenCalledWith("new@example.com", "securepass");
  });

  test("returns the result from signUpAction", async () => {
    const mockResult: AuthResult = { success: false, error: "Email already in use" };
    (signUpAction as ReturnType<typeof vi.fn>).mockResolvedValue(mockResult);

    const { result } = setup();
    let returnValue: AuthResult | undefined;

    await act(async () => {
      returnValue = await result.current.signUp("existing@example.com", "pass");
    });

    expect(returnValue).toEqual(mockResult);
  });

  test("sets isLoading to false even when signUpAction throws", async () => {
    (signUpAction as ReturnType<typeof vi.fn>).mockRejectedValue(new Error("Server error"));

    const { result } = setup();
    await act(async () => {
      await result.current.signUp("new@example.com", "pass").catch(() => {});
    });

    expect(result.current.isLoading).toBe(false);
  });
});

// ── handlePostSignIn: anonymous work ─────────────────────────────────────────

describe("handlePostSignIn — with anonymous work", () => {
  const anonWork = {
    messages: [{ role: "user", content: "Make a button" }],
    fileSystemData: { "/App.jsx": { content: "<button />" } },
  };

  beforeEach(() => {
    (signInAction as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true });
    (getAnonWorkData as ReturnType<typeof vi.fn>).mockReturnValue(anonWork);
    (createProject as ReturnType<typeof vi.fn>).mockResolvedValue({ id: "anon-project-id" });
  });

  test("creates a project with anon messages and file data", async () => {
    const { result } = setup();
    await act(async () => {
      await result.current.signIn("user@example.com", "pass");
    });

    expect(createProject).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: anonWork.messages,
        data: anonWork.fileSystemData,
      })
    );
  });

  test("project name includes a timestamp string", async () => {
    const { result } = setup();
    await act(async () => {
      await result.current.signIn("user@example.com", "pass");
    });

    const callArgs = (createProject as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(callArgs.name).toMatch(/Design from /);
  });

  test("clears anon work after creating the project", async () => {
    const { result } = setup();
    await act(async () => {
      await result.current.signIn("user@example.com", "pass");
    });

    expect(clearAnonWork).toHaveBeenCalled();
  });

  test("navigates to the new project", async () => {
    const { result } = setup();
    await act(async () => {
      await result.current.signIn("user@example.com", "pass");
    });

    expect(mockPush).toHaveBeenCalledWith("/anon-project-id");
  });

  test("does not call getProjects when anon work exists", async () => {
    const { result } = setup();
    await act(async () => {
      await result.current.signIn("user@example.com", "pass");
    });

    expect(getProjects).not.toHaveBeenCalled();
  });
});

describe("handlePostSignIn — anon work present but no messages", () => {
  beforeEach(() => {
    (signInAction as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true });
    (getAnonWorkData as ReturnType<typeof vi.fn>).mockReturnValue({
      messages: [],
      fileSystemData: {},
    });
  });

  test("falls through to getProjects when messages array is empty", async () => {
    (getProjects as ReturnType<typeof vi.fn>).mockResolvedValue([{ id: "existing-id" }]);

    const { result } = setup();
    await act(async () => {
      await result.current.signIn("user@example.com", "pass");
    });

    expect(getProjects).toHaveBeenCalled();
  });
});

// ── handlePostSignIn: existing projects ──────────────────────────────────────

describe("handlePostSignIn — no anon work, existing projects", () => {
  beforeEach(() => {
    (signInAction as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true });
    (getProjects as ReturnType<typeof vi.fn>).mockResolvedValue([
      { id: "proj-1" },
      { id: "proj-2" },
    ]);
  });

  test("navigates to the most recent project (index 0)", async () => {
    const { result } = setup();
    await act(async () => {
      await result.current.signIn("user@example.com", "pass");
    });

    expect(mockPush).toHaveBeenCalledWith("/proj-1");
  });

  test("does not create a new project when projects already exist", async () => {
    const { result } = setup();
    await act(async () => {
      await result.current.signIn("user@example.com", "pass");
    });

    expect(createProject).not.toHaveBeenCalled();
  });
});

// ── handlePostSignIn: no projects ─────────────────────────────────────────────

describe("handlePostSignIn — no anon work, no existing projects", () => {
  beforeEach(() => {
    (signInAction as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true });
    (getProjects as ReturnType<typeof vi.fn>).mockResolvedValue([]);
    (createProject as ReturnType<typeof vi.fn>).mockResolvedValue({ id: "brand-new-id" });
  });

  test("creates a new empty project", async () => {
    const { result } = setup();
    await act(async () => {
      await result.current.signIn("user@example.com", "pass");
    });

    expect(createProject).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: [],
        data: {},
      })
    );
  });

  test("new project name matches 'New Design #...' pattern", async () => {
    const { result } = setup();
    await act(async () => {
      await result.current.signIn("user@example.com", "pass");
    });

    const callArgs = (createProject as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(callArgs.name).toMatch(/^New Design #\d+$/);
  });

  test("navigates to the newly created project", async () => {
    const { result } = setup();
    await act(async () => {
      await result.current.signIn("user@example.com", "pass");
    });

    expect(mockPush).toHaveBeenCalledWith("/brand-new-id");
  });
});
