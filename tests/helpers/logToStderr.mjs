// Node 테스트 러너는 테스트 파일별 프로세스의 결과를 stdout으로 받는다. 앱 로그가 같은 통로에
// 섞이면 "Unable to deserialize cloned data"로 파일 전체가 무작위로 실패하므로 stderr로 보낸다.
console.log = console.error;
console.info = console.error;
console.debug = console.error;
