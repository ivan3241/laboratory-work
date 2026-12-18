// ЛР 14, вариант 11. Копирование вектора при передаче и возврате.
#include <cmath>
#include <iostream>
#include <limits>
#include <stdexcept>

class Vector3D {
private:
    double x = 0, y = 0, z = 0;

    // Проверяет, помещается ли вычисленная координата в поле типа double.
    static double component(long double value) {
        if (!std::isfinite(value) ||
            std::abs(value) > std::numeric_limits<double>::max())
            throw std::overflow_error("Координата результата слишком велика.");
        return static_cast<double>(value);
    }

public:
    // Нулевой вектор: поля уже получили начальные значения.
    Vector3D() { std::cout << "Vector3D()\n"; }

    // Создаём вектор с проверенными координатами.
    Vector3D(double x, double y, double z) : x(x), y(y), z(z) {
        if (!set(x, y, z)) throw std::invalid_argument("Некорректный вектор.");
        std::cout << "Vector3D(x, y, z)\n";
    }

    // У каждой копии собственные три поля, динамической памяти нет.
    Vector3D(const Vector3D& src) : x(src.x), y(src.y), z(src.z) {
        std::cout << "Vector3D(copy)\n";
    }

    // Для числовых полей достаточно автоматического завершения их жизни.
    ~Vector3D() {
        std::cout << "~Vector3D ";
        print();
        std::cout << '\n';
    }

    // Устанавливает координаты после проверки всей тройки.
    bool set(double x, double y, double z) {
        if (!std::isfinite(x) || !std::isfinite(y) || !std::isfinite(z))
            return false;
        this->x = x;
        this->y = y;
        this->z = z;
        return true;
    }

    // Геттеры возвращают отдельные координаты, сохраняя поля закрытыми.
    double getX() const { return x; }
    double getY() const { return y; }
    double getZ() const { return z; }

    // Выводит координаты в обычном порядке x, y, z.
    void print() const {
        std::cout << '(' << getX() << ", " << getY() << ", " << getZ() << ')';
    }

    // Евклидова норма. hypot учитывает масштаб координат.
    long double length() const {
        const auto n = std::hypot(static_cast<long double>(x), y, z);
        if (!std::isfinite(n))
            throw std::overflow_error("Длина слишком велика.");
        return n;
    }

    // Суммирует произведения соответствующих координат двух векторов.
    long double dot(const Vector3D& b) const {
        const long double ax = x, ay = y, az = z;
        const auto v = ax * b.x + ay * b.y + az * b.z;
        if (!std::isfinite(v))
            throw std::overflow_error("Переполнение произведения.");
        return v;
    }

    // Возвращает новый вектор. Порядок сомножителей задаёт направление.
    Vector3D cross(const Vector3D& b) const {
        const long double ax = x, ay = y, az = z;
        return Vector3D(component(ay * b.z - az * b.y),
                   component(az * b.x - ax * b.z),
                   component(ax * b.y - ay * b.x));
    }
};

// Параметр — копия исходного вектора. Возврат параметра вызывает
// копирование ещё раз: для параметра NRVO неприменима, move не объявлен.
Vector3D zeroCopy(Vector3D value) {
    value.set(0, 0, 0);
    return value;
}

int main() {
    Vector3D zero;
    double x, y, z;
    std::cout << "Введите x y z: ";
    if (!(std::cin >> x >> y >> z)) {
        std::cerr << "Ошибка ввода.\n";
        return 1;
    }
    try {
        Vector3D original(x, y, z);
        const auto length = original.length();
        Vector3D result = zeroCopy(original);
        std::cout << "Исходный вектор: "; original.print();
        std::cout << "\nРезультат: "; result.print();
        std::cout << "\nДлина исходного: " << length << '\n';
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
}
