from accounts.http import ApiError


def text(data, field, *, maximum, required=True):
    value = data.get(field, "")
    if not isinstance(value, str) or len(value) > maximum or (required and not value.strip()):
        raise ApiError(
            "Confira os campos informados.",
            fields={field: [f"Informe um texto de até {maximum} caracteres."]},
        )
    return value.strip()


def integer(data, field, minimum, maximum):
    value = data.get(field)
    if type(value) is not int or not minimum <= value <= maximum:
        raise ApiError(
            "Confira os campos informados.",
            fields={field: [f"Informe um número inteiro entre {minimum} e {maximum}."]},
        )
    return value


def boolean(data, field, default=None):
    value = data.get(field, default)
    if type(value) is not bool:
        raise ApiError("Confira os campos informados.", fields={field: ["Informe true ou false."]})
    return value
