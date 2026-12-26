import 'dart:convert';
import 'dart:ffi';
import 'dart:io';
import 'dart:typed_data';

import 'package:ffi/ffi.dart';

typedef _FileC = Void Function(Pointer<Uint8>, Size, Pointer<Uint8>, Size);
typedef _FileD = void Function(Pointer<Uint8>, int, Pointer<Uint8>, int);
typedef _CallC = Pointer<Uint8> Function(Pointer<Uint8>, Size, Pointer<Size>);
typedef _CallD = Pointer<Uint8> Function(Pointer<Uint8>, int, Pointer<Size>);
typedef _FreeC = Void Function(Pointer<Uint8>, Size);
typedef _FreeD = void Function(Pointer<Uint8>, int);

/// A refusal of the engine, with a message fit for the screen.
class EngineError implements Exception {
  final String message;
  EngineError(this.message);
  @override
  String toString() => message;
}

/// The Rust library, in mobile/rust. Its state belongs to the process: any isolate reaches the same engine.
class Engine {
  static String library = Platform.environment['NIHONGO_CORE'] ?? 'libnihongo_core.so';
  static final DynamicLibrary _lib = DynamicLibrary.open(library);
  static final _file = _lib.lookupFunction<_FileC, _FileD>('nl_file');
  static final _call = _lib.lookupFunction<_CallC, _CallD>('nl_call');
  static final _free = _lib.lookupFunction<_FreeC, _FreeD>('nl_free');

  static Pointer<Uint8> _copy(Uint8List b) {
    final p = malloc<Uint8>(b.length + 1);
    p.asTypedList(b.length).setAll(0, b);
    return p;
  }

  /// Hands over a content file. To be done before `open`.
  static void file(String name, Uint8List body) {
    final n = utf8.encode(name), a = _copy(n), b = _copy(body);
    _file(a, n.length, b, body.length);
    malloc.free(a);
    malloc.free(b);
  }

  static dynamic call(String method, [Map<String, Object?> args = const {}]) {
    final body = utf8.encode(jsonEncode({'m': method, ...args})), p = _copy(body), len = malloc<Size>();
    final r = _call(p, body.length, len), n = len.value;
    final answer = jsonDecode(utf8.decode(r.asTypedList(n))) as Map<String, dynamic>;
    _free(r, n);
    malloc.free(p);
    malloc.free(len);
    if (answer['err'] case final String e) throw EngineError(e);
    return answer['ok'];
  }
}
