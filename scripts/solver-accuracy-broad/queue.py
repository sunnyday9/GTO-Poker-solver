"""Serialize background studies and explicitly inherit redirected log handles."""
import ctypes,subprocess,sys
pid=int(sys.argv[1])
if pid:
 kernel=ctypes.windll.kernel32;kernel.OpenProcess.restype=ctypes.c_void_p;handle=kernel.OpenProcess(0x00100000,False,pid)
 if handle:
  kernel.WaitForSingleObject.argtypes=[ctypes.c_void_p,ctypes.c_ulong];kernel.WaitForSingleObject(handle,0xffffffff);kernel.CloseHandle.argtypes=[ctypes.c_void_p];kernel.CloseHandle(handle)
result=subprocess.run(sys.argv[2:],stdin=subprocess.DEVNULL,stdout=sys.stdout,stderr=sys.stderr,creationflags=subprocess.CREATE_NO_WINDOW);sys.exit(result.returncode)
