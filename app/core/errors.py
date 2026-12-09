"""统一结构化异常体系。

所有核心业务异常继承 AppError，支持：
- AppError(code, message, retryable=False, detail=None)
- 子类单参数构造：SubError(message, *, code=None, retryable=None, detail=None)
"""


class AppError(Exception):
    """结构化业务异常基类。"""

    default_code = 'internal'
    default_retryable = False
    strict_code = False  # 为 True 时，tasks.classify 直接信任 default_code，不再降级为正则猜错

    def __init__(self, *args, code=None, retryable=None, detail=None):
        if len(args) >= 2 and isinstance(args[0], str):
            resolved_code = args[0]
            msg = str(args[1])
            has_explicit_code = True
            if len(args) >= 3 and retryable is None:
                retryable = args[2]
            if len(args) >= 4 and detail is None:
                detail = args[3]
        elif len(args) == 1:
            msg = str(args[0])
            resolved_code = code or self.default_code
            has_explicit_code = bool(code or self.strict_code)
        else:
            msg = str(code or self.default_code)
            resolved_code = code or self.default_code
            has_explicit_code = bool(code or self.strict_code)

        super().__init__(msg)
        self.code = resolved_code
        self.message = msg
        self.retryable = bool(self.default_retryable if retryable is None else retryable)
        self.detail = detail
        self.explicit_code = has_explicit_code

    def to_dict(self) -> dict:
        d = {'error_code': self.code, 'retryable': self.retryable, 'message': self.message}
        if self.detail is not None:
            d['detail'] = self.detail
        return d
